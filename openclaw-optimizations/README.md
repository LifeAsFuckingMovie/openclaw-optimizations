# OpenClaw Optimizations

OpenClaw 优化模块，借鉴 Hermes Agent 的设计。

## 📦 安装

```bash
npm install openclaw-optimizations
```

## 🚀 快速开始

### 技能元数据

```typescript
import { parseFrontmatter, skillMatchesPlatform } from 'openclaw-optimizations/skill-metadata';

const skillContent = `
---
name: my-skill
description: My awesome skill
platforms: [macos, linux]
---

# My Skill
`;

const [metadata, body] = parseFrontmatter(skillContent);
console.log(metadata);
// { name: 'my-skill', description: 'My awesome skill', platforms: ['macos', 'linux'] }

const matches = skillMatchesPlatform(metadata);
console.log(matches); // true or false
```

### 内存管理器

```typescript
import { MemoryManager, BuiltinMemoryProvider } from 'openclaw-optimizations/memory-manager';

const manager = new MemoryManager({
  providers: [
    new BuiltinMemoryProvider({
      memoryPath: '~/.openclaw/workspace',
    }),
  ],
});

const results = await manager.search('test query');
console.log(results);
```

### 文件锁

```typescript
import { FileLock } from 'openclaw-optimizations/cron-scheduler';

const lock = new FileLock({
  lockDir: '~/.openclaw/locks',
  lockFileName: 'my-lock.lock',
});

const result = lock.acquire();
if (result.acquired) {
  try {
    // 执行需要锁的操作
    console.log('Lock acquired, doing work...');
  } finally {
    lock.release();
  }
}
```

### 交付目标解析

```typescript
import { parseDeliveryTarget } from 'openclaw-optimizations/cron-scheduler';

const target = parseDeliveryTarget('telegram:123456');
console.log(target);
// { platform: 'telegram', chatId: '123456', threadId: undefined }
```

### 子代理优化

```typescript
import { SubagentResultAggregator } from 'openclaw-optimizations/subagent-optimization';

const aggregator = new SubagentResultAggregator();

const tasks = [
  { id: 'task-1', prompt: 'Analyze this data' },
  { id: 'task-2', prompt: 'Summarize this text' },
  { id: 'task-3', prompt: 'Extract key points' },
];

const result = await aggregator.runParallelSubagents(tasks);
console.log(result);
```

## 📚 模块

### 技能元数据 (`skill-metadata`)

- `parseFrontmatter(content: string): [SkillMetadata, string]` - 解析 YAML frontmatter
- `skillMatchesPlatform(frontmatter: SkillMetadata): boolean` - 检查平台兼容性
- `extractSkillConfigVars(frontmatter: SkillMetadata): SkillConfigVar[]` - 提取配置变量
- `extractSkillConditions(frontmatter: SkillMetadata): SkillConditions` - 提取条件

### 内存管理器 (`memory-manager`)

- `MemoryManager` - 内存管理器类
- `BuiltinMemoryProvider` - 内置内存提供者
- `MemoryProvider` - 内存提供者接口

### Cron 调度器 (`cron-scheduler`)

- `FileLock` - 文件锁类
- `DeliveryTargetResolver` - 交付目标解析器
- `parseDeliveryTarget(target: string)` - 解析交付目标
- `formatDeliveryTarget(target: DeliveryTarget)` - 格式化交付目标

### 子代理优化 (`subagent-optimization`)

- `SubagentIsolationManager` - 子代理隔离管理器
- `RPCToolCallManager` - RPC 工具调用管理器
- `SubagentResultAggregator` - 子代理结果聚合器

## 🧪 测试

```bash
# 运行测试
npm test

# 运行测试并生成覆盖率报告
npm run test:coverage

# 监听模式
npm run test:watch
```

## 📖 文档

- [集成指南](./INTEGRATION_GUIDE_NPM_AND_PLUGIN.md)
- [npm 和插件对比](./NPM_VS_PLUGIN_COMPARISON.md)
- [最终完成报告](./FINAL_COMPLETION_REPORT.md)

## 🦐 傻虾Larry

感谢使用 OpenClaw 优化模块！

**项目状态**: ✅ 已完成
**最后更新**: 2026-04-19
**版本**: 1.0.0

🦐 傻虾Larry 为你服务！
