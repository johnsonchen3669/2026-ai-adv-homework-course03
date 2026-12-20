import path from 'node:path';
import { defineConfig } from 'vitest/config';
import { BaseSequencer } from 'vitest/node';

const ORDERED_FILES = [
  'test/integration/auth.test.js',
  'test/integration/products.test.js',
  'test/integration/cart.test.js',
  'test/integration/orders.test.js',
  'test/integration/adminProducts.test.js',
  'test/integration/adminOrders.test.js',
  'test/integration/pages.test.js',
];

class OrderedSequencer extends BaseSequencer {
  async sort(files) {
    const root = this.ctx.config.root;
    const toRel = (spec) => path.relative(root, spec.moduleId).replace(/\\/g, '/');
    return [...files].sort((a, b) => {
      const relA = toRel(a);
      const relB = toRel(b);
      const indexA = ORDERED_FILES.indexOf(relA);
      const indexB = ORDERED_FILES.indexOf(relB);
      if (indexA === -1 && indexB === -1) return relA.localeCompare(relB);
      if (indexA === -1) return 1;
      if (indexB === -1) return -1;
      return indexA - indexB;
    });
  }
}

export default defineConfig({
  test: {
    globals: true,
    include: ['test/integration/**/*.test.js'],
    fileParallelism: false,
    env: {
      DB_PATH: ':memory:',
      NODE_ENV: 'test',
      JWT_SECRET: 'test-jwt-secret',
    },
    sequence: {
      sequencer: OrderedSequencer,
    },
    hookTimeout: 10000,
  },
});
