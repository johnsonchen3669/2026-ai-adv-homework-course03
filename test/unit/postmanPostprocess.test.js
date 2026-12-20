const { postprocessCollection } = require('../../scripts/postprocess-postman');

describe('postprocessCollection', () => {
  describe('collection variables and baseUrl', () => {
    it('adds baseUrl (default http://localhost:3001), token, and sessionId variables without duplicating existing ones', () => {
      const collection = {
        info: { name: 'Test API' },
        variable: [{ key: 'baseUrl', value: 'http://localhost:3001', type: 'string' }],
        item: [],
      };
      const openapiSpec = { paths: {} };

      const result = postprocessCollection(collection, openapiSpec);

      const vars = Object.fromEntries(result.variable.map((v) => [v.key, v.value]));
      expect(vars).toEqual({
        baseUrl: 'http://localhost:3001',
        token: '',
        sessionId: '',
      });
      expect(result.variable).toHaveLength(3);
    });

    it('creates default baseUrl when collection has no variables', () => {
      const collection = {
        info: { name: 'Test API' },
        item: [],
      };

      const result = postprocessCollection(collection, { paths: {} });

      const vars = Object.fromEntries(result.variable.map((v) => [v.key, v.value]));
      expect(vars).toEqual({
        baseUrl: 'http://localhost:3001',
        token: '',
        sessionId: '',
      });
    });

    it('rewrites hardcoded host/protocol/port and raw URLs to {{baseUrl}} across nested folders', () => {
      const collection = {
        info: { name: 'Test API' },
        item: [
          {
            name: 'Products',
            item: [
              {
                name: '取得商品列表',
                request: {
                  method: 'GET',
                  url: {
                    raw: 'http://localhost:3001/api/products?page=1',
                    protocol: 'http',
                    host: ['localhost'],
                    port: '3001',
                    path: ['api', 'products'],
                    query: [{ key: 'page', value: '1', disabled: false }],
                  },
                },
              },
            ],
          },
          {
            name: 'String URL Request',
            request: {
              method: 'GET',
              url: 'https://example.com:8080/api/products/123',
            },
          },
        ],
      };

      const result = postprocessCollection(collection, { paths: {} });

      const nestedReq = result.item[0].item[0].request;
      expect(nestedReq.url.host).toEqual(['{{baseUrl}}']);
      expect(nestedReq.url.protocol).toBeUndefined();
      expect(nestedReq.url.port).toBeUndefined();
      expect(nestedReq.url.raw).toBe('{{baseUrl}}/api/products?page=1');

      const stringUrlReq = result.item[1].request;
      expect(stringUrlReq.url).toBe('{{baseUrl}}/api/products/123');
    });
  });

  describe('auth and noauth dispatch', () => {
    it('sets collection-level bearer {{token}} auth, sets noauth for public APIs, and clears per-request auth for protected APIs', () => {
      const openapiSpec = {
        paths: {
          '/api/products': {
            get: { summary: '取得商品列表' },
          },
          '/api/products/{id}': {
            get: { summary: '取得商品詳情' },
          },
          '/api/auth/login': {
            post: { summary: '登入', security: [] },
          },
          '/api/auth/profile': {
            get: { summary: '取得個人資料', security: [{ bearerAuth: [] }] },
          },
          '/api/orders/{id}/pay': {
            patch: { summary: '模擬付款', security: [{ bearerAuth: [] }] },
          },
        },
      };

      const collection = {
        info: { name: 'Test API' },
        item: [
          {
            name: 'Products',
            item: [
              {
                name: '取得商品列表',
                request: {
                  method: 'GET',
                  url: { host: ['{{baseUrl}}'], path: ['api', 'products'] },
                  auth: null,
                },
              },
              {
                name: '取得商品詳情',
                request: {
                  method: 'GET',
                  url: { host: ['{{baseUrl}}'], path: ['api', 'products', ':id'] },
                  auth: null,
                },
              },
            ],
          },
          {
            name: 'Auth',
            item: [
              {
                name: '登入',
                request: {
                  method: 'POST',
                  url: { host: ['{{baseUrl}}'], path: ['api', 'auth', 'login'] },
                  auth: null,
                },
              },
              {
                name: '取得個人資料',
                request: {
                  method: 'GET',
                  url: { host: ['{{baseUrl}}'], path: ['api', 'auth', 'profile'] },
                  auth: {
                    type: 'bearer',
                    bearer: [{ key: 'token', value: '{{bearerToken}}' }],
                  },
                },
              },
            ],
          },
          {
            name: 'Orders',
            item: [
              {
                name: '模擬付款',
                request: {
                  method: 'PATCH',
                  url: { host: ['{{baseUrl}}'], path: ['api', 'orders', ':id', 'pay'] },
                  auth: {
                    type: 'bearer',
                    bearer: [{ key: 'token', value: '{{bearerToken}}' }],
                  },
                },
              },
            ],
          },
        ],
      };

      const result = postprocessCollection(collection, openapiSpec);

      expect(result.auth).toEqual({
        type: 'bearer',
        bearer: [{ key: 'token', value: '{{token}}', type: 'string' }],
      });

      const [productsFolder, authFolder, ordersFolder] = result.item;
      expect(productsFolder.item[0].request.auth).toEqual({ type: 'noauth' });
      expect(productsFolder.item[1].request.auth).toEqual({ type: 'noauth' });
      expect(authFolder.item[0].request.auth).toEqual({ type: 'noauth' });

      expect(authFolder.item[1].request.auth).toBeUndefined();
      expect(ordersFolder.item[0].request.auth).toBeUndefined();
    });
  });

  describe('login and register token test script', () => {
    function runPostmanScript(execLines, { code, body }) {
      const store = {};
      const pm = {
        response: {
          code,
          json: () => body,
        },
        collectionVariables: {
          set: (key, value) => {
            store[key] = value;
          },
        },
      };
      const fn = new Function('pm', execLines.join('\n'));
      fn(pm);
      return store;
    }

    it('attaches a test script to login and register requests that saves data.token on 2xx responses only', () => {
      const collection = {
        info: { name: 'Test API' },
        item: [
          {
            name: 'Auth',
            item: [
              {
                name: '註冊新帳號',
                request: {
                  method: 'POST',
                  url: { host: ['{{baseUrl}}'], path: ['api', 'auth', 'register'] },
                },
                event: [],
              },
              {
                name: '登入',
                request: {
                  method: 'POST',
                  url: { host: ['{{baseUrl}}'], path: ['api', 'auth', 'login'] },
                },
                event: [],
              },
              {
                name: '取得個人資料',
                request: {
                  method: 'GET',
                  url: { host: ['{{baseUrl}}'], path: ['api', 'auth', 'profile'] },
                },
                event: [],
              },
            ],
          },
        ],
      };

      const result = postprocessCollection(collection, { paths: {} });
      const [registerItem, loginItem, profileItem] = result.item[0].item;

      const registerTest = registerItem.event.find((e) => e.listen === 'test');
      const loginTest = loginItem.event.find((e) => e.listen === 'test');
      const profileTest = profileItem.event.find((e) => e.listen === 'test');

      expect(registerTest).toBeDefined();
      expect(loginTest).toBeDefined();
      expect(profileTest).toBeUndefined();

      expect(
        runPostmanScript(registerTest.script.exec, {
          code: 201,
          body: { data: { user: { id: '1' }, token: 'reg-jwt' }, error: null },
        })
      ).toEqual({ token: 'reg-jwt' });

      expect(
        runPostmanScript(loginTest.script.exec, {
          code: 200,
          body: { data: { user: { id: '1' }, token: 'login-jwt' }, error: null },
        })
      ).toEqual({ token: 'login-jwt' });

      expect(
        runPostmanScript(loginTest.script.exec, {
          code: 401,
          body: { data: null, error: 'UNAUTHORIZED' },
        })
      ).toEqual({});

      expect(
        runPostmanScript(loginTest.script.exec, {
          code: 200,
          body: { data: {}, error: null },
        })
      ).toEqual({});
    });
  });

  describe('cart X-Session-Id header', () => {
    it('adds X-Session-Id: {{sessionId}} to cart requests without duplicating existing headers, and omits it on non-cart requests', () => {
      const openapiSpec = {
        paths: {
          '/api/cart': {
            get: { security: [{ bearerAuth: [] }, { sessionId: [] }] },
            post: { security: [{ bearerAuth: [] }, { sessionId: [] }] },
          },
          '/api/cart/{itemId}': {
            delete: { security: [{ bearerAuth: [] }, { sessionId: [] }] },
          },
          '/api/orders': {
            get: { security: [{ bearerAuth: [] }] },
          },
        },
      };

      const collection = {
        info: { name: 'Test API' },
        item: [
          {
            name: 'Cart',
            item: [
              {
                name: '查看購物車',
                request: {
                  method: 'GET',
                  url: { host: ['{{baseUrl}}'], path: ['api', 'cart'] },
                  header: [{ key: 'Accept', value: 'application/json' }],
                },
              },
              {
                name: '加入商品到購物車',
                request: {
                  method: 'POST',
                  url: { host: ['{{baseUrl}}'], path: ['api', 'cart'] },
                  header: [
                    { key: 'Content-Type', value: 'application/json' },
                    { key: 'x-session-id', value: 'old-value', disabled: true },
                  ],
                },
              },
              {
                name: '移除購物車項目',
                request: {
                  method: 'DELETE',
                  url: { host: ['{{baseUrl}}'], path: ['api', 'cart', ':itemId'] },
                },
              },
            ],
          },
          {
            name: 'Orders',
            item: [
              {
                name: '訂單列表',
                request: {
                  method: 'GET',
                  url: { host: ['{{baseUrl}}'], path: ['api', 'orders'] },
                  header: [{ key: 'Accept', value: 'application/json' }],
                },
              },
            ],
          },
        ],
      };

      const originalSnapshot = JSON.stringify(collection);
      const result = postprocessCollection(collection, openapiSpec);

      expect(JSON.stringify(collection)).toBe(originalSnapshot);

      const [getCart, postCart, deleteCart] = result.item[0].item;
      const [getOrders] = result.item[1].item;

      expect(getCart.request.header).toContainEqual({
        key: 'X-Session-Id',
        value: '{{sessionId}}',
        type: 'text',
      });

      const postSessionHeaders = postCart.request.header.filter(
        (h) => h.key.toLowerCase() === 'x-session-id'
      );
      expect(postSessionHeaders).toEqual([
        { key: 'X-Session-Id', value: '{{sessionId}}', type: 'text' },
      ]);

      expect(deleteCart.request.header).toEqual([
        { key: 'X-Session-Id', value: '{{sessionId}}', type: 'text' },
      ]);

      const orderSessionHeaders = getOrders.request.header.filter(
        (h) => h.key.toLowerCase() === 'x-session-id'
      );
      expect(orderSessionHeaders).toEqual([]);
    });
  });

  describe('integration with openapi-to-postmanv2 output', () => {
    it('postprocesses a real openapi-to-postmanv2 conversion accurately', async () => {
      const Converter = require('openapi-to-postmanv2');
      const spec = {
        openapi: '3.0.3',
        info: { title: 'Sample API', version: '1.0.0' },
        servers: [{ url: 'http://localhost:3001' }],
        components: {
          securitySchemes: {
            bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
            sessionId: { type: 'apiKey', in: 'header', name: 'X-Session-Id' },
          },
        },
        paths: {
          '/api/auth/login': {
            post: {
              summary: '登入',
              tags: ['Auth'],
              responses: { 200: { description: 'OK' } },
            },
          },
          '/api/products/{id}': {
            get: {
              summary: '商品詳情',
              tags: ['Products'],
              parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
              responses: { 200: { description: 'OK' } },
            },
          },
          '/api/cart/{itemId}': {
            patch: {
              summary: '修改數量',
              tags: ['Cart'],
              security: [{ bearerAuth: [] }, { sessionId: [] }],
              parameters: [{ name: 'itemId', in: 'path', required: true, schema: { type: 'string' } }],
              responses: { 200: { description: 'OK' } },
            },
          },
        },
      };

      const rawCollection = await new Promise((resolve, reject) => {
        Converter.convert({ type: 'json', data: spec }, { folderStrategy: 'Tags' }, (err, res) => {
          if (err || !res.result) return reject(err || new Error(res.reason));
          resolve(res.output[0].data);
        });
      });

      const result = postprocessCollection(rawCollection, spec);

      expect(result.auth).toEqual({
        type: 'bearer',
        bearer: [{ key: 'token', value: '{{token}}', type: 'string' }],
      });

      const findByName = (name) =>
        result.item.flatMap((folder) => folder.item).find((entry) => entry.name === name);

      const login = findByName('登入');
      const productDetail = findByName('商品詳情');
      const updateCart = findByName('修改數量');

      expect(login.request.url.raw).toBe('{{baseUrl}}/api/auth/login');
      expect(login.request.auth).toEqual({ type: 'noauth' });
      expect(login.event.some((e) => e.listen === 'test')).toBe(true);

      expect(productDetail.request.url.raw).toBe('{{baseUrl}}/api/products/:id');
      expect(productDetail.request.auth).toEqual({ type: 'noauth' });

      expect(updateCart.request.url.raw).toBe('{{baseUrl}}/api/cart/:itemId');
      expect(updateCart.request.auth).toBeUndefined();
      expect(updateCart.request.header).toContainEqual({
        key: 'X-Session-Id',
        value: '{{sessionId}}',
        type: 'text',
      });
    });
  });
});
