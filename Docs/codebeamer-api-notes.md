# CodeBeamer REST API 补充说明（供 MCP 开发者参考）

## 背景

现有 CodeBeamer MCP 工具缺少"项目成员"和"用户查询"能力，以下是通过 REST API 实际验证的经验总结，可作为新增 MCP 工具的参考。

## 环境与认证

- **Base URL**：`http://172.16.200.236:8080/cb/api`（凭据存于工作区 `cb-auth.json`）
- **认证方式**：HTTP Basic Auth（`Authorization: Basic base64(user:password)`）
- **curl 示例**：`curl.exe -s -u "USER:PASS" "<CB_URL>/v3/projects/344/members"`
- `CB_UNSAFE_SSL=true` 说明该环境可能存在自签名证书，MCP 实现时需支持跳过证书校验。

## 已验证可用的端点（API v3）

### 1. 项目成员列表（MCP 目前缺失此能力）

```
GET /api/v3/projects/{projectId}/members?page={n}
```

- **响应结构**：`{"page":1,"pageSize":25,"total":69,"members":[...]}`
- **成员元素**：
  - 用户：`{"id":380,"name":"jian.zhuang@keboda.com","type":"UserReference","email":"..."}`
  - 用户组：`{"id":29581234,"name":"CM_Body Electronics","type":"UserGroupReference"}`（无 email 字段）
- **分页注意**：
  - 默认 pageSize=25。
  - ⚠️ `?pagesize=100` 参数**不生效**（实测仍返回 25），只支持 `?page={n}` 逐页翻页，按 `total` 判断是否取完。
  - 建议新增 MCP 工具时内置自动翻页聚合，避免调用方多次调用。

### 2. 用户详情（按数字 ID）

```
GET /api/v3/users/{userId}
```

- **响应字段**（示例 user 380）：

```json
{
  "id": 380,
  "name": "SH2207046",              // 登录名 = 员工工号
  "firstName": "健",
  "lastName": "庄",
  "email": "jian.zhuang@keboda.com",
  "title": "软件设计工程师",
  "company": "keboda.com/上海科博达/研发中心/照明产品部/软件组/庄健",  // 完整组织路径
  "registryDate": "2022-09-06T14:08:28.285",
  "lastLoginDate": "2026-08-13T09:48:08.074",
  "status": "ACTIVATED"
}
```

- **实用点**：`name` 字段即员工工号（如 SH2207046），`company` 字段包含完整部门层级，可用于归属查询。

### 3. 用户搜索（⚠️ query 参数不生效，需变通）

```
GET /api/v3/users?query={"key":"name","operator":"is","value":"jian.zhuang@keboda.com"}
```

- **实测结果**：query 参数被忽略，直接返回全量用户分页列表（total=911），无法按姓名/邮箱过滤。
- **变通方案**：先从项目 members 拿到用户数字 ID，再调 `GET /users/{id}` 查详情。

### 4. 条目文档树子项（MCP 目前缺失此能力）

```
GET /api/v3/items/{itemId}/children
```

- **用途**：查询文档视图（Tracker 内 Heading/章节结构）中某条目的**直接子项**。MCP 现有工具均无法获取文档树父子关系：
  - cbQL（`search_items`）不支持文档树层级条件，`item.id IN (...)` 只能按 ID 集合查；
  - `get_item_relations` 只返回 associations（depend on/blocks/derived 等），文档树父子不是关联，实测返回空。
- **响应结构**：`{"page":1,"pageSize":25,"total":7,"itemRefs":[...]}`
- **子项元素**：`{"id":16919947,"name":"SWC_HssOutputCtl","type":"TrackerItemReference"}`，按文档顺序返回，仅含 id/name/type 摘要。
- **实测样例**：tracker 30889542（SWE.3 SW Detail Design Spec，项目 zDML4）中 Heading 条目 16919868「Actuator」返回 7 个子项（SWC_HssOutputCtl、SWC_FrontDisplayOutputCtl 等）；叶子 Heading（如 16919985、16919959）返回 `total=0`。
- **分页**：默认 pageSize=25，支持 `?page={n}` 翻页，按 `total` 判断是否取完（与 members 端点一致）。
- **递归注意**：children 只返回直接子项；遍历整棵文档树需对每个 Heading 类子项递归调用。

## 建议 MCP 新增的工具

| 工具名 | 建议签名 | 说明 |
|--------|----------|------|
| `list_project_members` | `(projectId: int, page?: int)` | 上文端点 1，建议自动翻页聚合全量 |
| `get_user_by_id` | 已有 `mcp_CodeBeamer_get_user` | 可用 |
| `search_users` | `(keyword: string)` | 按邮箱/登录名模糊搜索；需先确认服务端正确过滤语法，或拉取分页列表本地过滤 |
| `list_item_children` | `(itemId: int, page?: int, recursive?: bool)` | 上文端点 4，文档树直接子项；建议自动翻页，`recursive=true` 时按 Heading 递归聚合整棵子树 |

## MCP 现有工具的调用经验（补充）

- `mcp_CodeBeamer_search_items`（cbQL）中字符串值**必须用单引号**（如 `summary = 'xxx'`、`item.id IN (1,2)`），用双引号会报 "no viable alternative" 解析错误——MCP 自带示例写的双引号是错的。有效字段：`item.id`、`summary`、`tracker.id`、`status.name`、`assignedTo.name` 等；`item.name`、`name` 均无效，模糊搜索用 `summary LIKE '关键词'`。

- `mcp_CodeBeamer_get_tracker` 返回内容含 tracker 基本信息、字段 schema、前 100 个 item 列表，输出可能超过 2KB 被持久化到文件，需读文件获取完整内容。
- `mcp_CodeBeamer_get_project` 只返回项目基本信息（key/status/category/description），**不含成员列表**。
- 环境为 Windows/PowerShell，`curl` 需用 `curl.exe`，且无 `head` 命令，截断输出用 PowerShell 字符串方法处理。
