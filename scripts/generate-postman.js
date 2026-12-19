const fs = require('fs');
const path = require('path');
const Converter = require('openapi-to-postmanv2');
const { postprocessCollection } = require('./postprocess-postman');

const PROJECT_ROOT = path.join(__dirname, '..');
const OPENAPI_PATH = path.join(PROJECT_ROOT, 'openapi.json');
const OUTPUT_DIR = path.join(PROJECT_ROOT, 'postman');
const OUTPUT_PATH = path.join(OUTPUT_DIR, 'collection.json');

function convertOpenApiToPostman(openapiSpec) {
  return new Promise((resolve, reject) => {
    Converter.convert(
      { type: 'json', data: openapiSpec },
      { folderStrategy: 'Tags' },
      (err, conversionResult) => {
        if (err) {
          return reject(err);
        }
        if (!conversionResult || !conversionResult.result || !conversionResult.output?.length) {
          return reject(
            new Error(conversionResult?.reason || 'openapi-to-postmanv2 轉換失敗')
          );
        }
        resolve(conversionResult.output[0].data);
      }
    );
  });
}

function countRequests(items) {
  if (!Array.isArray(items)) return 0;
  return items.reduce((count, entry) => {
    if (Array.isArray(entry.item)) {
      return count + countRequests(entry.item);
    }
    return count + (entry.request ? 1 : 0);
  }, 0);
}

function validateOutputFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(raw);

  if (!parsed || typeof parsed !== 'object' || !parsed.info || !Array.isArray(parsed.item)) {
    throw new Error('輸出的 Postman Collection 結構無效（缺少 info 或 item）');
  }

  return parsed;
}

async function generatePostmanCollection() {
  if (!fs.existsSync(OPENAPI_PATH)) {
    throw new Error(`找不到 ${OPENAPI_PATH}，請先執行 npm run openapi`);
  }

  const openapiSpec = JSON.parse(fs.readFileSync(OPENAPI_PATH, 'utf8'));
  const rawCollection = await convertOpenApiToPostman(openapiSpec);
  const processedCollection = postprocessCollection(rawCollection, openapiSpec);

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(processedCollection, null, 2) + '\n', 'utf8');

  const validated = validateOutputFile(OUTPUT_PATH);
  const requestCount = countRequests(validated.item);
  console.log(`Postman Collection 已產生並通過 JSON 驗證：${path.relative(PROJECT_ROOT, OUTPUT_PATH)}（共 ${requestCount} 支請求）`);
  return validated;
}

if (require.main === module) {
  generatePostmanCollection().catch((err) => {
    console.error('[generate-postman] 產生失敗：', err.message);
    process.exit(1);
  });
}

module.exports = {
  generatePostmanCollection,
  OUTPUT_PATH,
};
