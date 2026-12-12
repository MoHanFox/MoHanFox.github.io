# mermaid（vendor）

文章正文里的 ` ```mermaid ` 围栏由这里的浏览器构建渲染，随仓库分发、不走 CDN。

| 项 | 值 |
|---|---|
| 包 | [mermaid](https://github.com/mermaid-js/mermaid) |
| 版本 | **12.4.1** |
| 文件 | `mermaid.min.js`（UMD/IIFE 构建，加载后挂到 `window.mermaid`） |
| 大小 | 5 757 583 字节（约 5.5 MiB） |
| SHA-256 | `9b5293fd4b93ee841010d1089147c585d2a29a7f9605070d2a0d8d3c32f90820` |
| 来源 | `https://cdn.jsdelivr.net/npm/mermaid@12.4.1/dist/mermaid.min.js` |
| 许可 | MIT（见上游仓库；本项目许可不覆盖它） |

## 为什么放这里而不是 CDN

站点要做到「断网也能画图」，同时避免第三方 CDN 成为单点。
代价是仓库多了 5.5 MiB，所以**只在页面里真的有 mermaid 图块时**才由
`assets/js/mermaid.js` 懒加载 —— 不含图的文章一次都不会请求它。

## 升级步骤

```bash
# 1) 取新版本的浏览器构建（注意主版本升级要先读上游 changelog）
curl -L "https://cdn.jsdelivr.net/npm/mermaid@<NEW_VERSION>/dist/mermaid.min.js" \
  -o assets/vendor/mermaid/mermaid.min.js

# 2) 记录新的大小与哈希，更新本文件的表格
node -e "const fs=require('fs'),c=require('crypto');const b=fs.readFileSync('assets/vendor/mermaid/mermaid.min.js');console.log(b.length, c.createHash('sha256').update(b).digest('hex'))"

# 3) 重新渲染一篇带图的文章，人工确认三件事：
#    · 图正常画出来（含 <br/> 换行）
#    · 语法错误的图块退化成「提示 + 源码」而不是白屏
#    · 展开/收起「查看源码」正常
node scripts/build-blog.mjs --data assets/data/demo-issues.json
python -m http.server 8000   # 打开 pages/blog/ 下任意文章页
```

## 约定

- 渲染入口只有 `assets/js/mermaid.js`：配置（主题、`securityLevel`、上限）都写在那一个文件里。
- 主题色不要直接写死颜色值，跟 `assets/css/base.css` 的设计令牌保持一致。
- `securityLevel` 保持 `strict`：图源码来自 Issue 正文，属于不可信输入。
