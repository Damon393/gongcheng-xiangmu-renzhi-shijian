import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveChatProviderConfig } from './aiService';

test('keeps the legacy OmniFlow chat endpoint by default', () => {
  assert.deepEqual(
    resolveChatProviderConfig({
      baseUrl: 'https://app.omniflow.team/api/',
      modelName: 'demo-model',
    }),
    {
      mode: 'omniflow',
      url: 'https://app.omniflow.team/api/v1/chat',
      model: 'demo-model',
    }
  );
});

test('uses the BigModel chat completions endpoint and normalizes zai model prefix', () => {
  assert.deepEqual(
    resolveChatProviderConfig({
      baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
      modelName: 'zai/glm-5.1',
    }),
    {
      mode: 'openai-compatible',
      url: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
      model: 'glm-5.1',
    }
  );
});

test('supports an explicit OpenAI-compatible completions path', () => {
  assert.deepEqual(
    resolveChatProviderConfig({
      baseUrl: 'https://example.com/api',
      modelName: 'example-model',
      completionsPath: '/v1/chat/completions',
    }),
    {
      mode: 'openai-compatible',
      url: 'https://example.com/api/v1/chat/completions',
      model: 'example-model',
    }
  );
});
