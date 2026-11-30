独立采集核心，派生自 Agent Observatory（MIT），上游提交 962ee46035a7cb5a5b9ad85bede28cacdcb925ad。保留运行时依赖源文件供本地重建。运行 npm run build:tokens 生成 server/vendor/token-core.js；工作台只加载本目录，不读取或调用观测台插件。数据目录由工作台显式传入。
