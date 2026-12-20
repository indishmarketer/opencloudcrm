# Server directory design

The implemented experience is provider first. Categories appear with the finder, provider cards come before all products, and searches return specific products inside those providers. Provider pages organize products by category. A shared comparison tray keeps selections across provider pages.

The console has three clearly named destinations: Providers, Directory page, and Search settings. Open a provider to manage its products. Provider/product editing uses a dedicated page and the blog writing canvas. Prices are maintained manually inside products.

Automatic pricing connections, scheduled import jobs, feed adapters, mapping controls and import review tools are removed. No such settings should be reintroduced without an explicit new request. See [catalog administration](server-catalog.md) for the current workflow and protections.

Retain chosen destination URLs, approval rules, existing IDs, optimistic versions, audit history and search-engine blocking. Do not publish drafts or enable indexing as part of design changes.