# 用 AtomDocs 复编专业核对单

先用 G8、G9 或 G10 对应的空白模板整理输入，让编制人核对引用和适用条件。使用包含本目录、scripts 和 plugins 的可信发行源码。项目准备和复算依赖 Bun，编译环境使用 AtomDocs Core 和 CLI 1.0.0a6、Markdown 后端 1.0.0a3。

在发行目录运行下面的命令。输入文件和新目录放在自己的业务工作区，第二个参数为填好的原始输入，第三个参数须为尚不存在的路径。

```sh
bun scripts/prepare-review.mjs G8 /path/to/input.json /path/to/review
atomdocs build /path/to/review --json
```

G9 选择商务标，G10 选择可研。生成项目的 input.json 是后续复编的业务输入，修订后直接再次构建。准备程序只写新目录。工程保留规则、脚本、声明和本次输入，复编只需本机运行环境。输入含原文，生成的整个工程与出稿均按原件权限保管。

读取本次成功构建的 dist/review.md。逐项表给出编号、对象、判定、比较值与原文位置，末尾可查来源版本和摘要。标注待核的项目回到 input.json 的 sources 核对原文。HX-REVIEW-COVERAGE 检查规则清单和计数是否完整，HX-REVIEW-FINDINGS 报告差异、待核和未覆盖项。发现争议时照实出单，证据偏移错误等输入故障会中止构建。预审单不能代替专业签审。

核对单由 AtomDocs 原生 Connector 调用本版技能脚本重算。目录内脚本会在本机执行，只使用可信发布版本。组织条款由专业团队选择并记录，项目升级时重新核对规则编号及版本，保留既有交付依据。
