<template>
  <div class="admin-page container">
    <div class="card admin-head">
      <div>
        <h2>管理后台</h2>
        <p class="admin-tip">按模块管理站点、用户、板块与帖子。</p>
      </div>
      <button v-if="authError" type="button" class="plain-btn" @click="retry">重新检查权限</button>
    </div>

    <div v-if="authError" class="card permission-card">
      <h3>暂时无法使用管理后台</h3>
      <p>{{ authError }}</p>
      <RouterLink to="/" class="text-link">返回论坛首页</RouterLink>
    </div>
    <div v-else-if="checking" class="card loading-card"><Loading /></div>

    <div v-else class="admin-layout">
      <aside class="card admin-sidebar">
        <div v-for="group in menuGroups" :key="group.title" class="side-group">
          <div class="side-title">{{ group.title }}</div>
          <template v-for="item in group.items" :key="item.key">
            <button
              v-if="!item.superAdminOnly || userStore.isSuperAdmin"
              type="button"
              class="side-item"
              :class="{ active: activePanel === item.key }"
              @click="activePanel = item.key"
            >{{ item.label }}</button>
          </template>
        </div>
      </aside>

      <main class="admin-main">
        <section v-show="activePanel === 'site'" class="card settings-card">
          <div class="settings-head"><h3>站点信息</h3><span class="settings-tip">站点名称、SEO 描述、Logo、页脚内容与搜索引擎验证。</span></div>
          <form class="settings-form" @submit.prevent="saveSiteSettings">
            <label class="settings-row"><span class="row-label">站点名称</span><input v-model.trim="siteForm.site_name" class="wide-input" type="text" maxlength="60" /></label>
            <label class="settings-row">
              <span class="row-label">站点描述（SEO）</span>
              <textarea v-model.trim="siteForm.site_description" class="footer-input" rows="3" maxlength="300" placeholder="用于搜索引擎结果摘要与 Spider 页面 description，建议 80~160 字；留空使用默认描述"></textarea>
            </label>
            <p class="section-hint">首页、版块与帖子页的 simple HTML 都会带上此描述与站点名称，方便 Google / Bing 收录。</p>
            <label class="settings-row">
              <span class="row-label">界面风格</span>
              <select v-model="siteForm.site_theme" class="wide-input">
                <option value="default">默认风格（现行样式）</option>
                <option value="classic">经典风格（老版 Discuz X3.4）</option>
              </select>
            </label>
            <p class="section-hint">全站默认皮肤；已登录用户在个人中心可自行切换覆盖。</p>
            <div class="settings-row">
              <span class="row-label">站点 Logo</span>
              <div class="logo-tools">
                <input type="file" accept="image/*" class="logo-file" :disabled="logoUploading" @change="uploadSiteLogo" />
                <button class="small-btn" type="button" :disabled="logoUploading" @click="clearSiteLogo">清除 Logo</button>
                <span v-if="logoUploading" class="section-hint">上传中…</span>
                <span v-else class="section-hint">上传后保存到 AOSS，链接长期有效</span>
              </div>
            </div>
            <label class="settings-row"><span class="row-label">Logo 地址</span><input v-model.trim="siteForm.site_logo" class="wide-input" type="text" maxlength="500" placeholder="也可直接填写外部图片地址；填写上传后的 Logo 时请留空" /></label>
            <div v-if="siteForm.site_logo_preview" class="site-logo-preview"><img :src="siteForm.site_logo_preview" alt="Logo 预览" @error="onLogoError" /></div>
            <label class="settings-row"><span class="row-label">Footer 内容</span><textarea v-model="siteForm.site_footer" class="footer-input" rows="5" maxlength="2000" placeholder="自定义页脚文字，支持换行；留空则不显示"></textarea></label>
            <label class="settings-row">
              <span class="row-label">搜索引擎验证</span>
              <textarea v-model="siteForm.site_verify_meta" class="footer-input" rows="4" maxlength="2000" placeholder='粘贴搜索引擎提供的验证 meta 标签，每行一个，例如：&#10;&lt;meta name="google-site-verification" content="..." /&gt;'></textarea>
            </label>
            <p class="section-hint">支持 Google、Bing、百度等搜索引擎的 meta 验证标签，可直接粘贴完整标签（每行一个）；保存后刷新前端页面即生效，可随时更换或清空。请勿删除已通过验证的标签，否则验证可能失效。</p>
            <div class="settings-actions"><button class="primary-btn" type="submit" :disabled="siteSaving">{{ siteSaving ? '保存中…' : '保存站点设置' }}</button></div>
          </form>
        </section>

        <section v-show="activePanel === 'seo'" class="card settings-card">
          <div class="settings-head"><h3>SEO 设置</h3><span class="settings-tip">规范域名、页面语言、关键词、标题与描述补全、ICP 备案、robots 附加规则与 Spider 输出上限。</span></div>
          <form class="settings-form" @submit.prevent="saveSeoSettings">
            <label class="settings-row"><span class="row-label">站点规范地址</span><input v-model.trim="seoForm.site_url" class="wide-input" type="text" maxlength="200" placeholder="https://stboy.tuuz.fun；留空则按访问域名生成 canonical 与站内链接" /></label>
            <p class="section-hint">用于 Spider 页面 canonical、站内链接与页脚链接；demo 与正式站共用时建议填正式域名，避免搜索引擎判定重复内容。仅接受 http(s) 域名，不含路径。</p>
            <label class="settings-row"><span class="row-label">页面语言</span><input v-model.trim="seoForm.site_language" class="small-input" type="text" maxlength="20" placeholder="zh-CN" /></label>
            <p class="section-hint">同步写入 &lt;html lang&gt;、language 与 content-language；留空默认 zh-CN，支持 en-US 等 BCP 47 标签。</p>
            <label class="settings-row"><span class="row-label">站点关键词</span><input v-model.trim="seoForm.site_keywords" class="wide-input" type="text" maxlength="300" placeholder="逗号分隔的关键词；留空则不输出 keywords meta" /></label>
            <label class="settings-row">
              <span class="row-label">标题分隔符</span>
              <select v-model="seoForm.seo_title_separator" class="small-input">
                <option value="-">-（短横线）</option>
                <option value="|">|（竖线）</option>
                <option value="·">·（中点）</option>
                <option value="_">_（下划线）</option>
                <option value="—">—（破折号）</option>
              </select>
            </label>
            <p class="section-hint">版块页、帖子页与 404 页标题后缀连接符，Spider 与 SPA 前端保持一致。</p>
            <label class="settings-row"><span class="row-label">描述补充文案</span><textarea v-model.trim="seoForm.seo_description_supplement" class="footer-input" rows="3" maxlength="300" placeholder="留空使用默认文案"></textarea></label>
            <p class="section-hint">当页面 meta description 不足 70 字符时自动补足；建议 60~120 字，配合「站点信息」里的站点描述使用。</p>
            <label class="settings-row"><span class="row-label">ICP 备案号</span><input v-model.trim="seoForm.site_icp" class="wide-input" type="text" maxlength="100" placeholder="例如：京ICP备12345678号；留空则不显示" /></label>
            <label class="settings-row"><span class="row-label">robots.txt 附加规则</span><textarea v-model.trim="seoForm.robots_extra" class="footer-input" rows="5" maxlength="2000" placeholder="每行一条，例如：Disallow: /tmp/&#10;追加在内置规则之后，不支持覆盖 Sitemap 声明"></textarea></label>
            <label class="settings-row"><span class="row-label">版块页主题数</span><input v-model.number="seoForm.spider_forum_topics_limit" class="small-input" type="number" min="10" max="100" /></label>
            <label class="settings-row"><span class="row-label">帖子页楼层数</span><input v-model.number="seoForm.spider_thread_posts_limit" class="small-input" type="number" min="10" max="2000" /></label>
            <p class="section-hint">控制搜索引擎 simple HTML 每页输出条数（10~100 / 10~2000）；调小可减少页面体积与回源开销，保存后即时生效。</p>
            <div class="settings-actions"><button class="primary-btn" type="submit" :disabled="seoSaving">{{ seoSaving ? '保存中…' : '保存 SEO 设置' }}</button></div>
          </form>
        </section>

        <section v-show="activePanel === 'status'" class="card settings-card">
          <div class="settings-head"><h3>论坛开关</h3><span class="settings-tip">仅超级管理员可切换。</span></div>
          <div class="forum-status-row">
            <span>当前状态：<strong :class="forumClosed ? 'status-closed' : 'status-open'">{{ forumClosed ? '已关闭' : '开放中' }}</strong></span>
            <button v-if="userStore.isSuperAdmin" class="primary-btn" type="button" :disabled="forumStatusSaving" @click="setForumClosed(!forumClosed)">{{ forumClosed ? '开启论坛' : '关闭论坛' }}</button>
            <span v-else class="section-hint">仅超级管理员可切换论坛开关</span>
          </div>
          <form class="settings-form" @submit.prevent="saveAuthSettings">
            <div class="settings-row">
              <span class="row-label">注册开关</span>
              <label class="inline-check"><input v-model="authForm.registration_enabled" type="checkbox" :disabled="!userStore.isSuperAdmin" /> 允许新用户注册</label>
            </div>
            <div class="settings-row">
              <span class="row-label">登录开关</span>
              <label class="inline-check"><input v-model="authForm.login_enabled" type="checkbox" :disabled="!userStore.isSuperAdmin" /> 允许普通用户登录（管理员始终可登录）</label>
            </div>
            <div class="settings-actions"><button class="primary-btn" type="submit" :disabled="authSaving || !userStore.isSuperAdmin">{{ authSaving ? '保存中…' : '保存注册/登录设置' }}</button></div>
            <p class="section-hint">关闭只拦截新注册 / 新登录；已登录用户的令牌不会失效。</p>
          </form>
        </section>

        <section v-show="activePanel === 'dashboard'" class="card settings-card">
          <div class="settings-head"><h3>看板设置</h3><span class="settings-tip">首页四个看板条数（1–50），以及「最新主题 / 最新回复」的取数板块。</span></div>
          <form class="settings-grid" @submit.prevent="saveDashboardSettings">
            <label v-for="item in dashboardFields" :key="item.key" class="settings-field"><span>{{ item.label }}</span><input v-model.number="dashboardForm[item.key]" class="small-input" type="number" min="1" max="50" /></label>
            <div class="source-picker">
              <div class="source-head">
                <span class="row-label">来源板块</span>
                <span class="section-hint">仅控制「最新主题」「最新回复」；不勾选即全部板块。已选 {{ dashboardForm.dashboard_source_fids.length }} / {{ forumOptions.length }}</span>
                <button class="small-btn" type="button" @click="selectAllSourceFids">全选</button>
                <button class="small-btn" type="button" @click="dashboardForm.dashboard_source_fids = []">全不选</button>
                <button class="small-btn" type="button" @click="toggleAllSourceForums">{{ allSourceForumsOpen ? '收起子版块' : '展开子版块' }}</button>
              </div>
              <div class="source-list">
                <div v-for="group in sourceGroups" :key="group.id" class="source-group">
                  <div class="source-group-head">
                    <button type="button" class="source-toggle" @click="sourceGroupOpen[group.id] = !isSourceGroupOpen(group.id)">{{ isSourceGroupOpen(group.id) ? '▾' : '▸' }}</button>
                    <strong class="source-group-name">{{ group.name }}</strong>
                    <span class="section-hint">{{ group.selected }} / {{ group.fids.length }}</span>
                    <button class="small-btn" type="button" @click="setSourceFids(group.fids, true)">全选本组</button>
                    <button class="small-btn" type="button" @click="setSourceFids(group.fids, false)">清空本组</button>
                  </div>
                  <div v-show="isSourceGroupOpen(group.id)" class="source-group-body">
                    <div v-for="forum in group.forums" :key="forum.id" class="source-forum">
                      <div class="source-forum-head">
                        <label class="inline-check source-forum-check">
                          <input type="checkbox" :checked="forum.selected === forum.fids.length" :ref="(el) => { if (el) el.indeterminate = forum.selected > 0 && forum.selected < forum.fids.length }" @change="setSourceFids(forum.fids, $event.target.checked)" />
                          <span class="source-forum-name">{{ forum.name }}</span>
                        </label>
                        <span v-if="forum.subForums.length" class="section-hint">{{ forum.selected }} / {{ forum.fids.length }}</span>
                        <button v-if="forum.subForums.length" type="button" class="source-toggle" :title="sourceForumOpen[forum.id] ? '收起子版块' : '展开子版块'" @click="sourceForumOpen[forum.id] = !sourceForumOpen[forum.id]">{{ sourceForumOpen[forum.id] ? '▾' : '▸' }}</button>
                      </div>
                      <div v-if="forum.subForums.length && sourceForumOpen[forum.id]" class="source-subs">
                        <label v-for="sub in forum.subForums" :key="sub.id" class="inline-check source-item">
                          <input v-model="dashboardForm.dashboard_source_fids" type="checkbox" :value="sub.id" />
                          <span>{{ sub.name }}</span>
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div class="refresh-row">
              <label class="settings-field"><span>刷新间隔（秒）</span><input v-model.number="dashboardForm.dashboard_refresh_interval" class="small-input" type="number" min="5" max="86400" /></label>
              <button class="small-btn" type="button" :disabled="refreshBusy" @click="refreshDashboardNow">{{ refreshBusy ? '刷新中…' : '立即刷新看板' }}</button>
              <span class="section-hint" v-if="dashboardRefresh.last_refresh_at">上次 {{ formatTs(dashboardRefresh.last_refresh_at) }}（{{ refreshOkText }}）· 下次约 {{ dashboardRefresh.next_refresh_in }}s 后</span>
              <span class="section-hint" v-else>尚未写入缓存：保存配置或点击「立即刷新」后，首页看板才会从 Redis 取到数据</span>
            </div>
            <button class="primary-btn" type="submit" :disabled="settingsSaving">保存配置</button>
          </form>
        </section>

        <section v-show="activePanel === 'userCache'" class="card settings-card">
          <div class="settings-head"><h3>用户信息缓存</h3><span class="settings-tip">帖子作者卡按 UID 独立缓存：命中走 Redis，未命中回源 MySQL。改资料/头像/积分后自动失效。</span></div>
          <form class="settings-form" @submit.prevent="saveUserCacheSettings">
            <label class="settings-row"><span class="row-label">缓存时长（秒）</span><input v-model.number="userCacheForm.user_cache_ttl" class="small-input" type="number" min="0" max="604800" /></label>
            <div class="settings-actions">
              <button class="primary-btn" type="submit" :disabled="userCacheSaving">{{ userCacheSaving ? '保存中…' : '保存缓存设置' }}</button>
              <button class="small-btn" type="button" :disabled="userCacheSaving" @click="clearUserCache">清空全部用户缓存</button>
            </div>
            <p class="section-hint">设为 0 表示关闭缓存（每次回源 MySQL）；默认 300 秒。头像为实时签名地址，不受缓存时长影响。</p>
          </form>
        </section>

        <section v-show="activePanel === 'rateLimit'" class="card settings-card">
          <div class="settings-head"><h3>访问限流</h3><span class="settings-tip">按客户端 IP 与登录账号分别限制每分钟请求数，超出后返回 429。</span></div>
          <form class="settings-form" @submit.prevent="saveRateLimitSettings">
            <div class="settings-row">
              <span class="row-label">限流开关</span>
              <label class="inline-check"><input v-model="rateLimitForm.enabled" type="checkbox" /> 启用全局限流</label>
            </div>
            <label class="settings-row"><span class="row-label">单 IP 每分钟上限</span><input v-model.number="rateLimitForm.ip_per_minute" class="small-input" type="number" min="0" max="100000" /></label>
            <label class="settings-row"><span class="row-label">单账号每分钟上限</span><input v-model.number="rateLimitForm.uid_per_minute" class="small-input" type="number" min="0" max="100000" /></label>
            <div class="settings-actions"><button class="primary-btn" type="submit" :disabled="rateLimitSaving">{{ rateLimitSaving ? '保存中…' : '保存限流设置' }}</button></div>
            <p class="section-hint">设为 0 表示该项不限制；默认 IP 600 次/分、单账号不限。白名单 IP 不受限流影响（由服务端 SECURE_WHITELIST_IPS 配置）：{{ (rateLimitInfo.whitelist_ips || []).join('、') || '未配置' }}。单请求体上限 {{ Math.round((rateLimitInfo.max_body_bytes || 4194304) / 1024 / 1024) }} MB。</p>
          </form>
        </section>

        <section v-show="activePanel === 'collector'" class="card settings-card">
          <div class="settings-head"><h3>采集器配置</h3><span class="settings-tip">控制采集器写入接口；可查看当前令牌，修改后请同步采集端。</span></div>
          <form class="settings-form" @submit.prevent="saveCollectorSettings">
            <div class="settings-row">
              <span class="row-label">写入状态</span>
              <div class="logo-tools">
                <label class="inline-check"><input v-model="collectorForm.enabled" type="checkbox" /> 允许采集器写入论坛</label>
                <span class="section-hint">{{ collectorForm.token_configured ? '当前已配置令牌' : '当前未配置令牌，写入会被拒绝' }}</span>
              </div>
            </div>
            <label class="settings-row"><span class="row-label">共享令牌</span><input v-model.trim="collectorForm.token" class="wide-input" type="text" maxlength="128" autocomplete="off" placeholder="可直接查看/修改；新令牌需 8~128 字符" /></label>
            <div class="settings-row">
              <span class="row-label">清除令牌</span>
              <label class="inline-check"><input v-model="collectorForm.clear_token" type="checkbox" /> 清空后台令牌（部署环境也未配置时采集器将被拒绝）</label>
            </div>
            <div class="settings-actions"><button class="primary-btn" type="submit" :disabled="collectorSaving">{{ collectorSaving ? '保存中…' : '保存采集器配置' }}</button></div>
          </form>
        </section>

        <section v-show="activePanel === 'attachDomain'" class="card settings-card">
          <div class="settings-head"><h3>附件设置</h3><span class="settings-tip">覆盖 AOSS 临时地址的输出域名（CDN），以及帖子内附件/图片链接的有效期。</span></div>
          <form class="settings-form" @submit.prevent="saveAttachDomainSettings">
            <div class="settings-row">
              <span class="row-label">域名覆盖</span>
              <label class="inline-check"><input v-model="attachDomainForm.enabled" type="checkbox" /> 启用 CDN 附件域名覆盖</label>
            </div>
            <label class="settings-row"><span class="row-label">附件域名</span><input v-model.trim="attachDomainForm.domain" class="wide-input" type="text" maxlength="200" placeholder="https://attach.tuuz.cc" /></label>
            <p class="section-hint">仅替换 AOSS 返回临时地址的协议与域名（如 https://image.tuuz.cc:433/file/... → https://attach.tuuz.cc/file/...），路径与签名查询参数不变；关闭后恢复 AOSS 原始域名。保存后立即生效，无需等缓存过期。</p>
            <div class="settings-actions"><button class="primary-btn" type="submit" :disabled="attachDomainSaving">{{ attachDomainSaving ? '保存中…' : '保存附件域名配置' }}</button></div>
          </form>
          <form class="settings-form attach-link-form" @submit.prevent="saveAttachLinkSettings">
            <label class="settings-row">
              <span class="row-label">附件链接有效期（秒）</span>
              <input v-model.number="attachLinkForm.temp_url_ttl" class="small-input" type="number" :min="attachLinkMin" :max="attachLinkMax" />
            </label>
            <p class="section-hint">同一附件在有效期内复用同一个签名地址（同一 md5 不重复生成），便于 CDN 长时间缓存；到期后下次访问自动重新签发。范围 {{ attachLinkMin }}~{{ attachLinkMax }} 秒（15 分钟~7 天），当前约 {{ attachLinkDays }} 天；修改只影响之后新签发/到期重签的链接。</p>
            <div class="settings-actions"><button class="primary-btn" type="submit" :disabled="attachLinkSaving">{{ attachLinkSaving ? '保存中…' : '保存附件链接有效期' }}</button></div>
          </form>
        </section>

        <section v-show="activePanel === 'sitemap'" class="card settings-card">
          <div class="settings-head"><h3>Sitemap / robots</h3><span class="settings-tip">动态生成 sitemap 索引与分页子站点地图，数据写入 Redis 缓存，不占用 MySQL 实时查询。</span></div>
          <form class="settings-form" @submit.prevent="saveSitemapSettings">
            <label class="settings-row"><span class="row-label">站点地址</span><input v-model.trim="sitemapForm.base_url" class="wide-input" type="text" maxlength="200" placeholder="https://stb.tuuz.cc；留空则按请求域名自动生成" /></label>
            <label class="settings-row">
              <span class="row-label">缓存时长（秒）</span>
              <input v-model.number="sitemapForm.cache_ttl" class="small-input" type="number" :min="sitemapMinTtl" :max="sitemapMaxTtl" />
            </label>
            <label class="settings-row">
              <span class="row-label">单个 Sitemap 链接数</span>
              <input v-model.number="sitemapForm.page_size" class="small-input" type="number" :min="sitemapMinPageSize" :max="sitemapMaxPageSize" />
            </label>
            <p class="section-hint">单个子 Sitemap 最多容纳 {{ sitemapMinPageSize }}~{{ sitemapMaxPageSize }} 条链接（默认 {{ sitemapDefaultPageSize }} 条，不超过协议上限 50000 条）；调小会增加分页数量。Sitemap 数据生成后写入 Redis，超过缓存时长后下次访问会自动重建；缓存时长范围 {{ sitemapMinTtl }}~{{ sitemapMaxTtl }} 秒（默认 3600 秒）。保存设置不会立即重建缓存，可点击「立即更新 Sitemap」。</p>
            <div class="settings-actions">
              <button class="primary-btn" type="submit" :disabled="sitemapSaving">{{ sitemapSaving ? '保存中…' : '保存 Sitemap 设置' }}</button>
              <button class="small-btn sitemap-refresh-btn" type="button" :disabled="sitemapRefreshing" @click="refreshSitemapNow">{{ sitemapRefreshing ? '生成中…' : '立即更新 Sitemap' }}</button>
            </div>
          </form>
          <div class="sitemap-status">
            <span>上次更新：{{ sitemapStatus.last_refresh_at ? formatTs(sitemapStatus.last_refresh_at) : '—' }}</span>
            <span>状态：{{ sitemapStatus.last_refresh_at ? (sitemapStatus.last_refresh_ok ? '成功' : '失败') : '未生成' }}</span>
            <span>缓存剩余：{{ sitemapStatus.expires_in > 0 ? sitemapStatus.expires_in + ' 秒' : '已过期/未生成' }}</span>
            <span>公开版块：{{ sitemapStatus.forum_count || 0 }}</span>
            <span>公开帖子：{{ sitemapStatus.thread_count || 0 }}（{{ sitemapStatus.thread_pages || 0 }} 个分页）</span>
            <span>当前缓存单页上限：{{ sitemapStatus.page_size_used || sitemapStatus.page_size || sitemapDefaultPageSize }} 条</span>
            <span>Redis：{{ sitemapStatus.redis_enabled ? '已启用' : '未启用（降级本地缓存）' }}</span>
          </div>
          <div class="sitemap-links">
            <div class="sitemap-link-row">
              <span class="sitemap-link-label">Sitemap 索引</span>
              <input class="sitemap-link-input" type="text" readonly :value="sitemapBase + '/sitemap.xml'" @focus="$event.target.select()" />
              <button class="small-btn" type="button" @click="copyText(sitemapBase + '/sitemap.xml', 'Sitemap 链接')">复制</button>
              <a class="small-btn sitemap-preview-link" :href="sitemapBase + '/sitemap.xml'" target="_blank" rel="noopener">预览</a>
            </div>
            <div class="sitemap-link-row">
              <span class="sitemap-link-label">robots.txt</span>
              <input class="sitemap-link-input" type="text" readonly :value="sitemapBase + '/robots.txt'" @focus="$event.target.select()" />
              <button class="small-btn" type="button" @click="copyText(sitemapBase + '/robots.txt', 'robots.txt 链接')">复制</button>
              <a class="small-btn sitemap-preview-link" :href="sitemapBase + '/robots.txt'" target="_blank" rel="noopener">预览</a>
            </div>
          </div>
          <p class="section-hint">
            把 Sitemap 索引链接提交到 Google Search Console / Bing Webmaster Tools 即可；点击「预览」可查看当前生成效果。
            <template v-if="sitemapStatus.thread_pages > 0">
              <br />分页预览：
              <a :href="sitemapBase + '/sitemap-forums.xml'" target="_blank" rel="noopener">sitemap-forums.xml</a>
              ·
              <a :href="sitemapBase + '/sitemap-threads/1.xml'" target="_blank" rel="noopener">sitemap-threads/1.xml</a>
            </template>
          </p>
        </section>

        <section v-show="activePanel === 'users'">
          <form class="card search-card" @submit.prevent="searchUsers">
            <input v-model.trim="searchQuery" class="search-input" type="search" placeholder="输入用户名或邮箱搜索用户" />
            <button class="primary-btn" type="submit" :disabled="listLoading">搜索用户</button>
          </form>
          <Loading v-if="listLoading && !users.length" />
          <EmptyState v-else-if="!users.length" text="没有找到用户" />
          <div v-else class="user-list">
            <div v-for="u in users" :key="u.uid" class="user-row">
              <strong class="user-name">{{ u.username || '未命名用户' }}</strong>
              <span class="user-meta">UID {{ u.uid }}</span>
              <span class="user-meta">{{ u.group_name || '会员' }}</span>
              <span class="user-meta credits">积分 {{ u.credits || 0 }}</span>
              <span class="user-meta">LV{{ levelOf(u) }}</span>
              <span class="user-meta user-regdate">注册 {{ formatDate(u.regdate) }}</span>
              <button class="small-btn" type="button" @click="openUserEdit(u)">修改</button>
            </div>
          </div>
          <div class="user-pager">
            <button class="plain-btn" type="button" :disabled="listLoading || currentPage <= 1" @click="goPage(currentPage - 1)">上一页</button>
            <span class="pager-info">{{ totalUsers ? `第 ${currentPage} / ${pageCount} 页，共 ${totalUsers} 人` : '暂无用户' }}</span>
            <button class="plain-btn" type="button" :disabled="listLoading || currentPage >= pageCount" @click="goPage(currentPage + 1)">下一页</button>
          </div>
        </section>

        <section v-show="activePanel === 'login'" class="card settings-card">
          <div class="settings-head"><h3>用户登录记录</h3><span class="settings-tip">最近成功登录的账号、IP 与时间。</span></div>
          <div class="log-table">
            <div class="log-row log-head"><span>用户</span><span>UID</span><span>IP</span><span>时间</span></div>
            <div v-for="row in loginRecords" :key="row.id" class="log-row"><span>{{ row.username || '—' }}</span><span>{{ row.uid }}</span><span>{{ row.ip || '—' }}</span><span>{{ formatDate(row.dateline) }}</span></div>
          </div>
          <div v-if="!loginRecords.length" class="section-hint">暂无登录记录</div>
        </section>

        <section v-show="activePanel === 'guestbook'" class="card settings-card">
          <div class="settings-head"><h3>反馈列表</h3><span class="settings-tip">仅超级管理员可见；打开即已读，支持关键词搜索与批量删除。</span></div>
          <form class="search-card" @submit.prevent="searchGuestbook">
            <input v-model.trim="guestbookQuery" class="search-input" type="search" placeholder="搜索联系方式、留言内容或 IP" />
            <button class="primary-btn" type="submit" :disabled="guestbookLoading">搜索</button>
          </form>
          <div class="guestbook-toolbar">
            <label class="inline-check"><input type="checkbox" :checked="guestbookAllSelected" @change="toggleGuestbookAll" /> 全选本页</label>
            <span class="section-hint">已选 {{ guestbookSelected.length }} 条</span>
            <button class="small-btn danger" type="button" :disabled="!guestbookSelected.length || guestbookDeleting" @click="deleteSelectedGuestbook">
              {{ guestbookDeleting ? '删除中…' : '批量删除' }}
            </button>
          </div>
          <Loading v-if="guestbookLoading && !guestbookList.length" />
          <EmptyState v-else-if="!guestbookList.length" text="暂无留言反馈" />
          <div v-else class="feedback-list">
            <div v-for="row in guestbookList" :key="row.id" class="feedback-row">
              <input v-model="guestbookSelected" type="checkbox" :value="row.id" />
              <div class="feedback-body">
                <div class="feedback-meta">
                  <span class="feedback-contact">{{ row.contact || '未留联系方式' }}</span>
                  <span class="user-meta">IP {{ row.ip || '—' }}</span>
                  <span class="user-meta">{{ formatDate(row.dateline) }}</span>
                  <span v-if="!row.is_read" class="feedback-unread">未读</span>
                </div>
                <div class="feedback-content">{{ row.content }}</div>
              </div>
            </div>
          </div>
          <div class="user-pager">
            <button class="plain-btn" type="button" :disabled="guestbookLoading || guestbookPage <= 1" @click="goGuestbookPage(guestbookPage - 1)">上一页</button>
            <span class="pager-info">{{ guestbookTotal ? `第 ${guestbookPage} / ${guestbookPageCount} 页，共 ${guestbookTotal} 条` : '暂无留言' }}</span>
            <button class="plain-btn" type="button" :disabled="guestbookLoading || guestbookPage >= guestbookPageCount" @click="goGuestbookPage(guestbookPage + 1)">下一页</button>
          </div>
        </section>

        <section v-show="activePanel === 'tree'" class="card settings-card">
          <div class="settings-head"><h3>板块层级</h3><span class="settings-tip">拖动行到目标板块下即可挂载；点击“独立”取消挂载。子板块默认收起。</span></div>
          <div class="settings-actions tree-toolbar">
            <button class="plain-btn" type="button" @click="expandAllTree">全部展开</button>
            <button class="plain-btn" type="button" @click="collapseAllTree">全部收起</button>
            <button class="plain-btn" type="button" @click="showNewForum = !showNewForum">{{ showNewForum ? '取消新增' : '新增板块' }}</button>
          </div>
          <div v-if="showNewForum" class="settings-grid new-forum-form">
            <input v-model.trim="newForum.name" class="small-input" type="text" placeholder="板块名称" />
            <select v-model.number="newForum.group_id" class="fid-select">
              <option v-for="g in forumGroups" :key="g.group_id" :value="g.group_id">{{ g.name }}</option>
            </select>
            <select v-model.number="newForum.parent_fid" class="fid-select">
              <option :value="0">作为独立板块</option>
              <option v-for="row in forumRows" :key="row.fid" :value="row.fid">{{ row.name }}</option>
            </select>
            <button class="primary-btn" type="button" :disabled="forumCreating" @click="createForum">{{ forumCreating ? '新增中…' : '确认新增' }}</button>
          </div>
          <div class="tree-table">
            <div v-for="row in visibleForumRows" :key="row.fid" class="tree-row" :class="{ 'drag-over': dragOverFid === row.fid, 'tree-child': row.depth > 0 }" draggable="true" @dragstart="onDragStart(row)" @dragover.prevent="dragOverFid = row.fid" @dragleave="dragOverFid = 0" @drop.prevent="onDrop(row)" @dragend="dragOverFid = 0">
              <span class="tree-name" :style="{ paddingLeft: row.depth * 22 + 'px' }">
                <button v-if="row.childCount" class="tree-toggle" type="button" @click.stop="toggleForumCollapse(row)">{{ collapsedFids[row.fid] ? '▸' : '▾' }}</button>
                <span v-else class="tree-spacer"></span>
                {{ row.name }}
              </span>
              <span class="tree-meta">父级：{{ parentName(row.parent_fid) }}</span>
              <button class="small-btn" type="button" @click="makeStandalone(row)">独立</button>
              <button class="small-btn danger" type="button" @click="removeForum(row)">删除</button>
            </div>
          </div>
          <button class="primary-btn" type="button" :disabled="treeSaving" @click="saveForumTree">{{ treeSaving ? '保存中…' : '保存层级' }}</button>
        </section>

        <section v-show="activePanel === 'levels'" class="card settings-card">
          <div class="settings-head"><h3>版块等级门槛</h3><span class="settings-tip">可见范围与看帖、发帖、回帖所需等级（1–100）。</span></div>
          <div v-if="levelLoading" class="section-hint">等级配置加载中…</div>
          <div v-else class="level-table">
            <div class="level-row level-row-head"><span>版块</span><span>可见范围</span><span>看帖等级</span><span>发帖等级</span><span>回帖等级</span></div>
            <div v-for="row in forumLevels" :key="row.fid" class="level-row"><span class="level-name">{{ row.name }}</span><select v-model.number="row.view_scope" class="fid-select"><option :value="0">游客可见</option><option :value="1">登录用户可见</option><option :value="2">LV1+ 可见</option></select><input v-model.number="row.view_level" class="small-input" type="number" min="1" max="100" /><input v-model.number="row.post_level" class="small-input" type="number" min="1" max="100" /><input v-model.number="row.reply_level" class="small-input" type="number" min="1" max="100" /></div>
          </div>
          <button class="primary-btn" type="button" :disabled="levelSaving || levelLoading" @click="saveForumLevels">保存等级门槛</button>
        </section>

      </main>

    <Modal v-model:visible="userEditVisible" :title="editingUser ? '修改用户 - ' + (editingUser.username || editingUser.uid) : '修改用户'" width="640px">
      <div v-if="editingUser" class="admin-section">
        <div class="section-title">角色与等级</div>
        <div v-if="editingUser.roleLoading" class="section-hint">角色加载中…</div>
        <template v-else>
          <div class="role-row">
            <span class="role-label">版主</span>
            <select v-model.number="moderatorFids[editingUser.uid]" class="fid-select"><option :value="0">请选择版块</option><option v-for="f in forumOptions" :key="f.id" :value="f.id">{{ f.name }}</option></select>
            <button class="small-btn" type="button" :disabled="busyUids[editingUser.uid]" @click="assignRole(editingUser, 'moderator', moderatorFids[editingUser.uid])">分配版主</button>
            <span v-for="r in moderatorRoles(editingUser)" :key="'m-' + r.fid" class="role-tag">{{ roleLabel(r) }}<button type="button" class="tag-remove" @click="revokeRole(editingUser, 'moderator', r.fid)">撤销</button></span>
          </div>
          <div v-for="item in globalRoles" :key="item.role" v-show="canManageRole(item.role)" class="role-row">
            <span class="role-label">{{ item.label }}</span>
            <span v-if="hasRole(editingUser, item.role)" class="role-tag active">已拥有</span>
            <button v-if="hasRole(editingUser, item.role)" class="small-btn" type="button" @click="revokeRole(editingUser, item.role)">撤销</button>
            <template v-else><span class="section-hint">未分配</span><button class="small-btn" type="button" @click="assignRole(editingUser, item.role)">分配</button></template>
          </div>
          <div class="role-row">
            <span class="role-label">用户等级</span>
            <select :value="levelOf(editingUser)" class="fid-select" :disabled="busyUids[editingUser.uid]" @change="setUserLevel(editingUser, $event.target.value)"><option v-for="n in 6" :key="n" :value="n">LV{{ n }}</option></select>
            <span class="section-hint">设定后优先于积分自动等级</span>
          </div>
        </template>
      </div>
      <div v-if="editingUser" class="admin-section">
        <div class="section-title">调整积分</div>
        <div class="credit-row">
          <input v-model.number="creditForms[editingUser.uid].delta" class="small-input" type="number" placeholder="增减值" />
          <input v-model.trim="creditForms[editingUser.uid].remark" class="remark-input" type="text" placeholder="备注（可选）" />
          <button class="small-btn" type="button" :disabled="busyUids[editingUser.uid]" @click="adjustCredits(editingUser)">调整积分</button>
        </div>
      </div>
      <template #footer>
        <button class="btn-plain" type="button" @click="userEditVisible = false">关闭</button>
      </template>
    </Modal>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import api from '@/api'
import { useSiteStore } from '@/stores/site'
import { useUserStore } from '@/stores/user'
import { useToast } from '@/components/common/useToast'
import { relativeTime } from '@/utils/format'
import Loading from '@/components/common/Loading.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import Modal from '@/components/common/Modal.vue'

const pageSize = 30
const globalRoles = [{ role: 'super_moderator', label: '超级版主' }, { role: 'admin', label: '管理员', superAdminOnly: true }]
const menuGroups = [
  { title: '概览设置', items: [{ key: 'site', label: '站点信息' }, { key: 'seo', label: 'SEO 设置' }, { key: 'status', label: '论坛开关' }, { key: 'dashboard', label: '看板设置' }, { key: 'userCache', label: '用户信息缓存' }, { key: 'rateLimit', label: '限流设置' }, { key: 'collector', label: '采集器配置' }, { key: 'attachDomain', label: '附件设置' }, { key: 'sitemap', label: 'Sitemap 设置' }] },
  { title: '用户管理', items: [{ key: 'users', label: '用户列表与权限' }, { key: 'login', label: '登录记录' }] },
  { title: '论坛板块管理', items: [{ key: 'tree', label: '板块层级' }, { key: 'levels', label: '等级门槛' }] },
  { title: '站长反馈', items: [{ key: 'guestbook', label: '反馈列表', superAdminOnly: true }] },
]
const siteStore = useSiteStore()
const userStore = useUserStore()
const { toast } = useToast()

const checking = ref(true)
const authError = ref('')
const activePanel = ref('site')
const searchQuery = ref('')
const users = ref([])
const listLoading = ref(false)
const currentPage = ref(1)
const pageCount = ref(1)
const totalUsers = ref(0)
const guestbookList = ref([])
const guestbookQuery = ref('')
const guestbookLoading = ref(false)
const guestbookDeleting = ref(false)
const guestbookPage = ref(1)
const guestbookPageCount = ref(1)
const guestbookTotal = ref(0)
const guestbookSelected = ref([])
const guestbookAllSelected = computed(() =>
  guestbookList.value.length > 0 && guestbookList.value.every((r) => guestbookSelected.value.includes(r.id)),
)
const userEditVisible = ref(false)
const editingUser = ref(null)
const moderatorFids = reactive({})
const creditForms = reactive({})
const busyUids = reactive({})
const dashboardFields = [
  { key: 'dashboard_image_count', label: '轮播图片数量' },
  { key: 'dashboard_latest_threads_count', label: '最新发帖数量' },
  { key: 'dashboard_latest_replies_count', label: '最新回复数量' },
  { key: 'dashboard_hot_topics_count', label: '最新热帖数量' },
]
const defaultDashboardSettings = () => ({ dashboard_image_count: 12, dashboard_latest_threads_count: 12, dashboard_latest_replies_count: 12, dashboard_hot_topics_count: 12, dashboard_source_fids: [], dashboard_refresh_interval: 60 })
const dashboardForm = reactive(defaultDashboardSettings())
const settingsSaving = ref(false)
// 用户信息缓存设置
const userCacheForm = reactive({ user_cache_ttl: 300 })
const userCacheSaving = ref(false)
const rateLimitForm = reactive({ enabled: true, ip_per_minute: 600, uid_per_minute: 0 })
const rateLimitInfo = reactive({ whitelist_ips: [], max_body_bytes: 4194304 })
const rateLimitSaving = ref(false)
// 看板刷新状态：后台定时写入 Redis；这里展示上次刷新、距下次刷新倒计时，并支持手动立即刷新。
const dashboardRefresh = reactive({ interval: 60, last_refresh_at: 0, last_refresh_ok: false, next_refresh_in: 0 })
const refreshBusy = ref(false)
function formatTs(ts) { return ts ? new Date(ts * 1000).toLocaleString() : '—' }
const refreshOkText = computed(() => (dashboardRefresh.last_refresh_at ? (dashboardRefresh.last_refresh_ok ? '成功' : '失败') : ''))
async function loadDashboardRefreshStatus() {
  try { const data = await api.admin.dashboardRefreshStatus(); if (data) Object.assign(dashboardRefresh, data) } catch { /* 状态拉取失败不打扰 */ }
}
async function refreshDashboardNow() {
  refreshBusy.value = true
  try { const data = await api.admin.dashboardRefreshNow(); if (data) Object.assign(dashboardRefresh, data); toast('看板已立即刷新', 'success') } catch (e) { handleError(e, '看板刷新失败') } finally { refreshBusy.value = false }
}
// 全选来源板块：只勾现有板块，避免把历史脏 fid 带回去。
function selectAllSourceFids() {
  dashboardForm.dashboard_source_fids = forumOptions.value.map((f) => f.id)
}
const collectorForm = reactive({ enabled: true, token: '', token_configured: false, clear_token: false })
const collectorSaving = ref(false)
const attachDomainForm = reactive({ enabled: true, domain: 'https://attach.tuuz.cc' })
const attachDomainSaving = ref(false)
const attachLinkMin = 900
const attachLinkMax = 604800
const attachLinkForm = reactive({ temp_url_ttl: 86400 })
const attachLinkSaving = ref(false)
const attachLinkDays = computed(() => {
  const n = Number(attachLinkForm.temp_url_ttl) || 0
  return n > 0 ? String(Number((n / 86400).toFixed(2))) : '—'
})
const sitemapForm = reactive({ base_url: '', cache_ttl: 3600, page_size: 20000 })
const sitemapMinTtl = 60
const sitemapMaxTtl = 604800
const sitemapMinPageSize = 500
const sitemapMaxPageSize = 50000
const sitemapDefaultPageSize = 20000
const sitemapSaving = ref(false)
const sitemapRefreshing = ref(false)
const sitemapStatus = reactive({
  last_refresh_at: 0,
  last_refresh_ok: false,
  expires_in: 0,
  forum_count: 0,
  thread_count: 0,
  thread_pages: 0,
  page_size: 20000,
  page_size_used: 0,
  redis_enabled: false,
})
const sitemapBase = computed(() => {
  const raw = sitemapForm.base_url || (typeof window !== 'undefined' ? window.location.origin : '')
  return raw.replace(/\/+$/, '')
})
const siteForm = reactive({ site_name: '', site_description: '', site_logo: '', site_logo_hash: '', site_logo_preview: '', site_footer: '', site_theme: 'default', site_verify_meta: '' })
const siteSaving = ref(false)
// SEO 专项设置：规范域名、语言、关键词、标题分隔符、描述补充、ICP、robots 与 Spider 输出上限
const seoForm = reactive({
  site_url: '',
  site_language: 'zh-CN',
  site_keywords: '',
  seo_title_separator: '-',
  seo_description_supplement: '',
  site_icp: '',
  robots_extra: '',
  spider_forum_topics_limit: 100,
  spider_thread_posts_limit: 2000,
})
const seoSaving = ref(false)
const logoUploading = ref(false)
const forumClosed = ref(false)
const forumStatusSaving = ref(false)
const authForm = reactive({ registration_enabled: true, login_enabled: true })
const authSaving = ref(false)
const forumLevels = ref([])
const levelLoading = ref(false)
const levelSaving = ref(false)
const forumRows = ref([])
const treeSaving = ref(false)
const dragFid = ref(0)
const dragOverFid = ref(0)
const collapsedFids = reactive({})
const showNewForum = ref(false)
const forumCreating = ref(false)
const newForum = reactive({ name: '', group_id: 0, parent_fid: 0 })
const forumGroups = ref([])
const loginRecords = ref([])

const forumOptions = computed(() => siteStore.forumTree.flatMap((group) => group.forums.flatMap((forum) => [forum, ...(forum.subForums || [])])))
// 来源板块按「分组 → 主板块 → 子版块」分层展示，避免 200 多个板块散列难以分辨归属。
const selectedSourceSet = computed(() => new Set((dashboardForm.dashboard_source_fids || []).map(Number)))
const sourceGroups = computed(() => siteStore.forumTree.map((group) => {
  const countSelected = (fids) => fids.reduce((n, id) => n + (selectedSourceSet.value.has(id) ? 1 : 0), 0)
  const forums = (group.forums || []).map((forum) => {
    const subs = forum.subForums || []
    const fids = [forum.id, ...subs.map((s) => s.id)]
    return { ...forum, subForums: subs, fids, selected: countSelected(fids) }
  })
  const fids = forums.flatMap((f) => f.fids)
  return { id: group.id, name: group.name, forums, fids, selected: countSelected(fids) }
}))
const sourceGroupOpen = reactive({})
const sourceForumOpen = reactive({})
function isSourceGroupOpen(id) { return sourceGroupOpen[id] !== false }
const allSourceForumsOpen = computed(() => sourceGroups.value.some((g) => g.forums.some((f) => f.subForums.length && sourceForumOpen[f.id])))
function toggleAllSourceForums() {
  const open = !allSourceForumsOpen.value
  for (const g of sourceGroups.value) for (const f of g.forums) if (f.subForums.length) sourceForumOpen[f.id] = open
}
function setSourceFids(fids, checked) {
  const set = new Set(selectedSourceSet.value)
  for (const id of fids) { if (checked) set.add(id); else set.delete(id) }
  dashboardForm.dashboard_source_fids = [...set]
}

function levelOf(user) { return Number(user.level) || 1 }
function ensureCreditForm(uid) { if (!creditForms[uid]) creditForms[uid] = { delta: 0, remark: '' }; return creditForms[uid] }
function formatDate(value) { return value ? relativeTime(value) : '—' }
function roleLabel(row) {
  if (row.role === 'moderator') { const fid = Number(row.fid) || 0; return '版主（' + (forumOptions.value.find((f) => f.id === fid)?.name || ('fid ' + fid)) + '）' }
  return row.role === 'super_moderator' ? '超级版主' : row.role === 'admin' ? '管理员' : row.role
}
function moderatorRoles(user) { return (user.roles || []).filter((r) => r.role === 'moderator') }
function hasRole(user, role, fid = 0) { return (user.roles || []).some((r) => r.role === role && (Number(r.fid) || 0) === fid) }
function canManageRole(role) { const item = globalRoles.find((r) => r.role === role); return !item?.superAdminOnly || userStore.isSuperAdmin }
function friendlyError(error, fallback) {
  const message = String(error?.message || '')
  if (error?.code === 403 || /权限|管理员|Auth_fail/i.test(message)) return '当前账号没有管理员权限，请联系站点管理员分配后重试。'
  return message || fallback
}
function handleError(error, fallback) { const message = friendlyError(error, fallback); if (message.includes('没有管理员权限')) authError.value = message; else toast(message, 'error') }

async function loadUserRoles(user) {
  user.roleLoading = true
  try { user.roles = (await api.admin.roles(user.uid)) || [] } catch (e) { user.roles = []; handleError(e, '角色列表加载失败') } finally { user.roleLoading = false }
}
async function loadUsers() {
  listLoading.value = true
  try {
    const data = await api.admin.users({ q: searchQuery.value.trim(), page: currentPage.value, limit: pageSize })
    const list = data?.list || []
    list.forEach((u) => { u.roles = []; u.roleLoading = false; moderatorFids[u.uid] = 0; ensureCreditForm(u.uid) })
    users.value = list
    totalUsers.value = Number(data?.total) || 0
    pageCount.value = Math.max(1, Number(data?.page_count) || 1)
    if (!list.length && currentPage.value > 1) { currentPage.value = pageCount.value; await loadUsers(); return }
    await Promise.all(users.value.map(loadUserRoles))
  } catch (e) { users.value = []; totalUsers.value = 0; pageCount.value = 1; handleError(e, '用户列表加载失败') } finally { listLoading.value = false }
}
function goPage(page) { if (page < 1 || page > pageCount.value || page === currentPage.value) return; currentPage.value = page; loadUsers() }
function searchUsers() { currentPage.value = 1; loadUsers() }
function openUserEdit(user) { editingUser.value = user; userEditVisible.value = true }
function onLogoError(event) { event.target.style.display = 'none' }
async function uploadSiteLogo(event) {
  const input = event.target
  const file = input.files && input.files[0]
  if (!file) return
  if (!file.type.startsWith('image/')) { toast('请选择图片文件', 'warning'); input.value = ''; return }
  if (file.size > 10 * 1024 * 1024) { toast('Logo 图片不能超过 10MB', 'warning'); input.value = ''; return }
  logoUploading.value = true
  try {
    const data = await api.upload.image(file)
    siteForm.site_logo_hash = data?.hash || ''
    siteForm.site_logo = ''
    siteForm.site_logo_preview = data?.url || data?.detail || ''
    toast('Logo 已上传到 AOSS，保存后生效', 'success')
  } catch (e) {
    handleError(e, 'Logo 上传失败')
  } finally {
    logoUploading.value = false
    input.value = ''
  }
}
function clearSiteLogo() { siteForm.site_logo = ''; siteForm.site_logo_hash = ''; siteForm.site_logo_preview = '' }
async function loadSiteSettings() {
  try {
    const data = await api.admin.siteSettings()
    siteForm.site_name = data?.site_name || ''
    siteForm.site_description = data?.site_description || ''
    siteForm.site_logo = data?.site_logo || ''
    siteForm.site_logo_hash = data?.site_logo_hash || ''
    siteForm.site_logo_preview = data?.site_logo || ''
    siteForm.site_footer = data?.site_footer || ''
    siteForm.site_theme = data?.site_theme === 'classic' ? 'classic' : 'default'
    siteForm.site_verify_meta = data?.site_verify_meta || ''
  } catch (e) { toast('站点设置加载失败', 'error') }
}
async function saveSiteSettings() {
  if (!siteForm.site_name) { toast('请填写站点名称', 'warning'); return }
  siteSaving.value = true
  try {
    const payload = { site_name: siteForm.site_name, site_description: siteForm.site_description, site_logo: siteForm.site_logo_hash ? '' : siteForm.site_logo, site_logo_hash: siteForm.site_logo_hash, site_footer: siteForm.site_footer, site_theme: siteForm.site_theme, site_verify_meta: siteForm.site_verify_meta }
    const data = await api.admin.updateSiteSettings(payload)
    siteForm.site_name = data?.site_name || siteForm.site_name
    siteForm.site_description = data?.site_description || siteForm.site_description
    siteForm.site_logo_hash = data?.site_logo_hash || ''
    siteForm.site_logo = data?.site_logo_hash ? '' : (data?.site_logo || '')
    siteForm.site_logo_preview = data?.site_logo || ''
    siteForm.site_footer = data?.site_footer || ''
    siteForm.site_theme = data?.site_theme === 'classic' ? 'classic' : 'default'
    siteForm.site_verify_meta = data?.site_verify_meta || ''
    await siteStore.load(true)
    toast('站点设置已保存', 'success')
  } catch (e) { handleError(e, '站点设置保存失败') } finally { siteSaving.value = false }
}
function applySeoForm(data) {
  seoForm.site_url = data?.site_url || ''
  seoForm.site_language = data?.site_language || 'zh-CN'
  seoForm.site_keywords = data?.site_keywords || ''
  seoForm.seo_title_separator = data?.seo_title_separator || '-'
  seoForm.seo_description_supplement = data?.seo_description_supplement || ''
  seoForm.site_icp = data?.site_icp || ''
  seoForm.robots_extra = data?.robots_extra || ''
  seoForm.spider_forum_topics_limit = Number(data?.spider_forum_topics_limit ?? 100)
  seoForm.spider_thread_posts_limit = Number(data?.spider_thread_posts_limit ?? 2000)
}
async function loadSeoSettings() {
  try {
    applySeoForm(await api.admin.seoSettings())
  } catch (e) { toast('SEO 设置加载失败', 'error') }
}
async function saveSeoSettings() {
  const forumLimit = Number(seoForm.spider_forum_topics_limit)
  const threadLimit = Number(seoForm.spider_thread_posts_limit)
  if (!Number.isInteger(forumLimit) || forumLimit < 10 || forumLimit > 100) { toast('版块页主题数需为 10 到 100', 'warning'); return }
  if (!Number.isInteger(threadLimit) || threadLimit < 10 || threadLimit > 2000) { toast('帖子页楼层数需为 10 到 2000', 'warning'); return }
  seoSaving.value = true
  try {
    const payload = {
      site_url: seoForm.site_url,
      site_language: seoForm.site_language,
      site_keywords: seoForm.site_keywords,
      seo_title_separator: seoForm.seo_title_separator,
      seo_description_supplement: seoForm.seo_description_supplement,
      site_icp: seoForm.site_icp,
      robots_extra: seoForm.robots_extra,
      spider_forum_topics_limit: forumLimit,
      spider_thread_posts_limit: threadLimit,
    }
    applySeoForm(await api.admin.updateSeoSettings(payload))
    await siteStore.load(true)
    toast('SEO 设置已保存', 'success')
  } catch (e) { handleError(e, 'SEO 设置保存失败') } finally { seoSaving.value = false }
}
async function loadForumStatus() {
  try {
    const data = await api.admin.forumStatus()
    forumClosed.value = !!data?.closed
    authForm.registration_enabled = data?.registration_enabled !== false
    authForm.login_enabled = data?.login_enabled !== false
  } catch (e) { handleError(e, '论坛状态加载失败') }
}
async function setForumClosed(closed) {
  forumStatusSaving.value = true
  try { const data = await api.admin.updateForumStatus(closed); forumClosed.value = !!data?.closed; await siteStore.load(true); toast(forumClosed.value ? '论坛已关闭' : '论坛已开放', 'success') } catch (e) { handleError(e, '论坛状态保存失败') } finally { forumStatusSaving.value = false }
}
async function saveAuthSettings() {
  authSaving.value = true
  try {
    const data = await api.admin.updateForumStatus({
      closed: forumClosed.value,
      registration_enabled: authForm.registration_enabled,
      login_enabled: authForm.login_enabled,
    })
    forumClosed.value = !!data?.closed
    authForm.registration_enabled = data?.registration_enabled !== false
    authForm.login_enabled = data?.login_enabled !== false
    await siteStore.load(true)
    toast('注册/登录设置已保存', 'success')
  } catch (e) { handleError(e, '注册/登录设置保存失败') } finally { authSaving.value = false }
}
async function loadDashboardSettings() {
  try {
    const data = (await api.admin.dashboardSettings()) || {}
    Object.assign(dashboardForm, defaultDashboardSettings(), data)
    dashboardForm.dashboard_source_fids = (data.dashboard_source_fids || []).map(Number)
  } catch { toast('看板配置加载失败', 'error') }
}
async function saveDashboardSettings() {
  settingsSaving.value = true
  try {
    const payload = {}
    for (const item of dashboardFields) {
      const n = Number(dashboardForm[item.key])
      if (!Number.isInteger(n) || n < 1 || n > 50) { toast(item.label + '需为 1 到 50', 'warning'); return }
      payload[item.key] = n
    }
    const interval = Number(dashboardForm.dashboard_refresh_interval)
    if (!Number.isInteger(interval) || interval < 5 || interval > 86400) { toast('刷新间隔需为 5 到 86400 秒', 'warning'); return }
    payload.dashboard_source_fids = (dashboardForm.dashboard_source_fids || []).map(Number)
    payload.dashboard_refresh_interval = interval
    const data = await api.admin.updateDashboardSettings(payload)
    Object.assign(dashboardForm, defaultDashboardSettings(), data || {})
    dashboardForm.dashboard_source_fids = (data?.dashboard_source_fids || []).map(Number)
    dashboardForm.dashboard_refresh_interval = Number(data?.dashboard_refresh_interval) || 60
    await loadDashboardRefreshStatus()
    toast('看板配置已保存', 'success')
  } catch (e) { handleError(e, '看板配置保存失败') } finally { settingsSaving.value = false }
}
async function loadUserCacheSettings() {
  try {
    const data = await api.admin.userCacheSettings()
    userCacheForm.user_cache_ttl = Number(data?.user_cache_ttl ?? 300)
  } catch { toast('用户信息缓存配置加载失败', 'error') }
}
async function saveUserCacheSettings() {
  userCacheSaving.value = true
  try {
    const ttl = Number(userCacheForm.user_cache_ttl)
    if (!Number.isInteger(ttl) || ttl < 0 || ttl > 604800) { toast('缓存时长需为 0 到 604800 秒', 'warning'); return }
    const data = await api.admin.updateUserCacheSettings({ user_cache_ttl: ttl })
    userCacheForm.user_cache_ttl = Number(data?.user_cache_ttl ?? ttl)
    toast(ttl === 0 ? '已关闭用户信息缓存' : '用户信息缓存设置已保存', 'success')
  } catch (e) { handleError(e, '用户信息缓存保存失败') } finally { userCacheSaving.value = false }
}
async function clearUserCache() {
  userCacheSaving.value = true
  try {
    await api.admin.clearUserCache()
    toast('用户缓存已清空，下次访问将回源 MySQL', 'success')
  } catch (e) { handleError(e, '清空用户缓存失败') } finally { userCacheSaving.value = false }
}
async function loadRateLimitSettings() {
  try {
    const data = await api.admin.rateLimitSettings()
    rateLimitForm.enabled = data?.enabled !== false
    rateLimitForm.ip_per_minute = Number(data?.ip_per_minute ?? 600)
    rateLimitForm.uid_per_minute = Number(data?.uid_per_minute ?? 0)
    rateLimitInfo.whitelist_ips = data?.whitelist_ips || []
    rateLimitInfo.max_body_bytes = Number(data?.max_body_bytes || 4194304)
  } catch (e) { handleError(e, '限流配置加载失败') }
}
async function saveRateLimitSettings() {
  rateLimitSaving.value = true
  try {
    const ip = Number(rateLimitForm.ip_per_minute)
    const uid = Number(rateLimitForm.uid_per_minute)
    if (!Number.isInteger(ip) || ip < 0 || ip > 100000 || !Number.isInteger(uid) || uid < 0 || uid > 100000) {
      toast('限流上限需为 0 到 100000 的整数', 'warning')
      return
    }
    const data = await api.admin.updateRateLimitSettings({
      enabled: rateLimitForm.enabled,
      ip_per_minute: ip,
      uid_per_minute: uid,
    })
    rateLimitForm.enabled = data?.enabled !== false
    rateLimitForm.ip_per_minute = Number(data?.ip_per_minute ?? ip)
    rateLimitForm.uid_per_minute = Number(data?.uid_per_minute ?? uid)
    rateLimitInfo.whitelist_ips = data?.whitelist_ips || []
    rateLimitInfo.max_body_bytes = Number(data?.max_body_bytes || 4194304)
    toast('限流设置已保存', 'success')
  } catch (e) { handleError(e, '限流配置保存失败') } finally { rateLimitSaving.value = false }
}
async function loadCollectorSettings() {
  try {
    const data = await api.admin.collectorSettings()
    collectorForm.enabled = data?.enabled !== false
    collectorForm.token_configured = !!data?.token_configured
    collectorForm.token = data?.token || ''
    collectorForm.clear_token = false
  } catch (e) { handleError(e, '采集器配置加载失败') }
}
async function saveCollectorSettings() {
  collectorSaving.value = true
  try {
    const data = await api.admin.updateCollectorSettings({
      enabled: collectorForm.enabled,
      token: collectorForm.token,
      clear_token: collectorForm.clear_token,
    })
    collectorForm.enabled = data?.enabled !== false
    collectorForm.token_configured = !!data?.token_configured
    collectorForm.token = data?.token || ''
    collectorForm.clear_token = false
    toast('采集器配置已保存', 'success')
  } catch (e) { handleError(e, '采集器配置保存失败') } finally { collectorSaving.value = false }
}
async function loadAttachDomainSettings() {
  try {
    const data = await api.admin.attachDomainSettings()
    attachDomainForm.enabled = data?.enabled !== false
    attachDomainForm.domain = data?.domain || data?.default_domain || 'https://attach.tuuz.cc'
  } catch (e) { handleError(e, '附件域名配置加载失败') }
}
async function saveAttachDomainSettings() {
  if (attachDomainForm.enabled && !attachDomainForm.domain) { toast('请填写附件域名', 'warning'); return }
  attachDomainSaving.value = true
  try {
    const data = await api.admin.updateAttachDomainSettings({ enabled: attachDomainForm.enabled, domain: attachDomainForm.domain })
    attachDomainForm.enabled = data?.enabled !== false
    attachDomainForm.domain = data?.domain || attachDomainForm.domain
    toast('附件域名配置已保存', 'success')
  } catch (e) { handleError(e, '附件域名配置保存失败') } finally { attachDomainSaving.value = false }
}
async function loadAttachLinkSettings() {
  try {
    const data = await api.admin.attachLinkSettings()
    attachLinkForm.temp_url_ttl = Number(data?.temp_url_ttl ?? 86400)
  } catch (e) { handleError(e, '附件链接有效期配置加载失败') }
}
async function saveAttachLinkSettings() {
  const ttl = Number(attachLinkForm.temp_url_ttl)
  if (!Number.isInteger(ttl) || ttl < attachLinkMin || ttl > attachLinkMax) { toast('附件链接有效期需为 900 到 604800 秒', 'warning'); return }
  attachLinkSaving.value = true
  try {
    const data = await api.admin.updateAttachLinkSettings({ temp_url_ttl: ttl })
    attachLinkForm.temp_url_ttl = Number(data?.temp_url_ttl ?? ttl)
    toast('附件链接有效期已保存', 'success')
  } catch (e) { handleError(e, '附件链接有效期保存失败') } finally { attachLinkSaving.value = false }
}
async function copyText(text, label = '链接') {
  if (!text) return
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
    } else {
      const el = document.createElement('textarea')
      el.value = text
      el.setAttribute('readonly', '')
      el.style.position = 'fixed'
      el.style.opacity = '0'
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
    }
    toast(`${label}已复制`, 'success')
  } catch (e) {
    toast('复制失败，请手动选中复制', 'error')
  }
}
async function loadSitemapSettings() {
  try {
    const data = await api.admin.sitemapSettings()
    sitemapForm.base_url = data?.base_url || ''
    sitemapForm.cache_ttl = Number(data?.cache_ttl ?? 3600)
    sitemapForm.page_size = Number(data?.page_size ?? sitemapDefaultPageSize)
  } catch (e) { handleError(e, 'Sitemap 设置加载失败') }
}
async function loadSitemapStatus() {
  try { const data = await api.admin.sitemapStatus(); if (data) Object.assign(sitemapStatus, data) } catch { /* 状态拉取失败不打扰 */ }
}
async function saveSitemapSettings() {
  const ttl = Number(sitemapForm.cache_ttl)
  const pageSize = Number(sitemapForm.page_size)
  if (!Number.isInteger(ttl) || ttl < sitemapMinTtl || ttl > sitemapMaxTtl) { toast(`缓存时长需为 ${sitemapMinTtl} 到 ${sitemapMaxTtl} 秒`, 'warning'); return }
  if (!Number.isInteger(pageSize) || pageSize < sitemapMinPageSize || pageSize > sitemapMaxPageSize) {
    toast(`单个 Sitemap 链接数需为 ${sitemapMinPageSize} 到 ${sitemapMaxPageSize} 条`, 'warning'); return
  }
  sitemapSaving.value = true
  try {
    const data = await api.admin.updateSitemapSettings({ base_url: sitemapForm.base_url, cache_ttl: ttl, page_size: pageSize })
    sitemapForm.base_url = data?.base_url || ''
    sitemapForm.cache_ttl = Number(data?.cache_ttl ?? ttl)
    sitemapForm.page_size = Number(data?.page_size ?? pageSize)
    toast('Sitemap 设置已保存', 'success')
  } catch (e) { handleError(e, 'Sitemap 设置保存失败') } finally { sitemapSaving.value = false }
}
async function refreshSitemapNow() {
  sitemapRefreshing.value = true
  try {
    const data = await api.admin.sitemapRefresh()
    if (data) Object.assign(sitemapStatus, data)
    toast('Sitemap 已立即更新', 'success')
  } catch (e) { handleError(e, 'Sitemap 更新失败') } finally { sitemapRefreshing.value = false }
}
async function loadForumLevels() {
  levelLoading.value = true
  try { const data = await api.admin.forumLevels(); forumLevels.value = (data?.list || []).map((row) => ({ ...row, view_scope: Number(row.view_scope) || 0, view_level: Number(row.view_level) || 1, post_level: Number(row.post_level) || 1, reply_level: Number(row.reply_level) || 1 })) } catch (e) { handleError(e, '等级门槛加载失败') } finally { levelLoading.value = false }
}
async function saveForumLevels() {
  levelSaving.value = true
  try {
    for (const row of forumLevels.value) { const scope = Number(row.view_scope); const view = Number(row.view_level); const post = Number(row.post_level); const reply = Number(row.reply_level); if (!Number.isInteger(scope) || scope < 0 || scope > 2) { toast(row.name + ' 的可见范围无效', 'warning'); return } if (!Number.isInteger(view) || !Number.isInteger(post) || !Number.isInteger(reply) || view < 1 || view > 100 || post < 1 || post > 100 || reply < 1 || reply > 100) { toast(row.name + ' 的等级需为 1 到 100', 'warning'); return } }
    for (const row of forumLevels.value) await api.admin.updateForumLevels(row.fid, row.view_scope, row.view_level, row.post_level, row.reply_level)
    toast('等级门槛已保存', 'success')
    await siteStore.load(true)
  } catch (e) { handleError(e, '等级门槛保存失败') } finally { levelSaving.value = false }
}
function flattenForumTree(nodes, depth, out) { for (const node of nodes || []) { out.push({ fid: node.fid, name: node.name, parent_fid: Number(node.parent_fid) || 0, group_id: node.group_id, depth }); flattenForumTree(node.children, depth + 1, out) } return out }
function reorderRows() {
  const byParent = {}
  const childCounts = {}
  for (const row of forumRows.value) { const pid = Number(row.parent_fid) || 0; if (pid) childCounts[pid] = (childCounts[pid] || 0) + 1; (byParent[pid] = byParent[pid] || []).push(row) }
  for (const row of forumRows.value) { row.childCount = childCounts[row.fid] || 0; if (row.childCount && collapsedFids[row.fid] === undefined) collapsedFids[row.fid] = true }
  const out = []
  const seen = {}
  const walk = (pid, depth) => { for (const row of byParent[pid] || []) { if (seen[row.fid]) continue; seen[row.fid] = true; row.depth = depth; out.push(row); walk(Number(row.fid), depth + 1) } }
  walk(0, 0)
  for (const row of forumRows.value) if (!seen[row.fid]) { row.depth = 0; out.push(row); seen[row.fid] = true }
  forumRows.value = out
}
async function loadForumTree() {
  try {
    const data = await api.admin.forumTree()
    const list = data?.list || []
    forumGroups.value = list.map((g) => ({ group_id: g.group_id, name: g.name }))
    if (!newForum.group_id && list.length) newForum.group_id = Number(list[0].group_id) || 0
    const flat = []
    for (const group of list) flattenForumTree(group.forums, 0, flat)
    forumRows.value = flat
    reorderRows()
  } catch (e) { handleError(e, '板块层级加载失败') }
}
function parentName(pid) { const p = forumRows.value.find((r) => Number(r.fid) === Number(pid)); return p ? p.name : '独立板块' }
const visibleForumRows = computed(() => forumRows.value.filter((row) => {
  let pid = Number(row.parent_fid) || 0
  for (let i = 0; i < 100 && pid; i++) {
    if (collapsedFids[pid]) return false
    const parent = forumRows.value.find((r) => Number(r.fid) === pid)
    pid = parent ? Number(parent.parent_fid) || 0 : 0
  }
  return true
}))
function toggleForumCollapse(row) { collapsedFids[row.fid] = !collapsedFids[row.fid] }
function expandAllTree() { for (const fid of Object.keys(collapsedFids)) collapsedFids[fid] = false }
function collapseAllTree() { for (const row of forumRows.value) if (row.childCount) collapsedFids[row.fid] = true }
async function createForum() {
  if (!newForum.name.trim()) { toast('请填写板块名称', 'warning'); return }
  if (!newForum.group_id) { toast('请选择分组', 'warning'); return }
  forumCreating.value = true
  try {
    await api.admin.createForum({ name: newForum.name.trim(), group_id: Number(newForum.group_id), parent_fid: Number(newForum.parent_fid) || 0 })
    newForum.name = ''
    showNewForum.value = false
    await loadForumTree()
    await siteStore.load(true)
    toast('板块已新增', 'success')
  } catch (e) { handleError(e, '板块新增失败') } finally { forumCreating.value = false }
}
async function removeForum(row) {
  if (!window.confirm(`确定删除板块“${row.name}”吗？`)) return
  try {
    await api.admin.deleteForum(row.fid)
    await loadForumTree()
    await siteStore.load(true)
    toast('板块已删除', 'success')
  } catch (e) { handleError(e, '板块删除失败') }
}
function isDescendant(targetFid, childFid) { let cur = Number(childFid) || 0; for (let i = 0; i < 100 && cur; i++) { if (cur === Number(targetFid)) return true; const row = forumRows.value.find((r) => Number(r.fid) === cur); cur = row ? Number(row.parent_fid) || 0 : 0 } return false }
function onDragStart(row) { dragFid.value = row.fid }
function onDrop(target) {
  const fid = Number(dragFid.value) || 0
  if (!fid || fid === Number(target.fid) || isDescendant(fid, Number(target.fid))) { dragFid.value = 0; return }
  const moved = forumRows.value.find((r) => Number(r.fid) === fid)
  if (!moved) return
  moved.parent_fid = Number(target.fid)
  forumRows.value = forumRows.value.filter((r) => Number(r.fid) !== fid)
  const idx = forumRows.value.findIndex((r) => Number(r.fid) === Number(target.fid))
  forumRows.value.splice(idx + 1, 0, moved)
  reorderRows()
  dragFid.value = 0
}
function makeStandalone(row) { row.parent_fid = 0; reorderRows() }
async function saveForumTree() {
  treeSaving.value = true
  try { const list = forumRows.value.map((row, index) => ({ fid: row.fid, parent_fid: Number(row.parent_fid) || 0, display_order: index })); const data = await api.admin.updateForumTree(list); const flat = []; for (const group of data?.list || []) flattenForumTree(group.forums, 0, flat); forumRows.value = flat; reorderRows(); await siteStore.load(true); toast('板块层级已保存', 'success') } catch (e) { handleError(e, '板块层级保存失败') } finally { treeSaving.value = false }
}
async function loadLoginRecords() { try { const data = await api.admin.loginRecords({ limit: 50 }); loginRecords.value = data?.list || [] } catch (e) { toast(e.message || '登录记录加载失败', 'error') } }
async function setUserLevel(user, level) { busyUids[user.uid] = true; try { await api.admin.setUserLevel(user.uid, level); user.level = Number(level); toast('用户等级已保存', 'success') } catch (e) { handleError(e, '用户等级保存失败') } finally { busyUids[user.uid] = false } }
async function checkAdmin() {
  checking.value = true
  authError.value = ''
  users.value = []
  if (!userStore.isLogin) { authError.value = '请先登录管理员账号后再访问管理后台。'; checking.value = false; return }
  await loadUsers()
  if (authError.value) return
  await Promise.all([loadSiteSettings(), loadSeoSettings(), loadForumStatus(), loadForumLevels(), loadDashboardSettings(), loadUserCacheSettings(), loadCollectorSettings(), loadAttachDomainSettings(), loadAttachLinkSettings(), loadSitemapSettings(), loadSitemapStatus(), loadForumTree(), loadLoginRecords(), loadDashboardRefreshStatus()])
  checking.value = false
}
function retry() { checkAdmin() }
async function assignRole(user, role, fid = 0) {
  if (!canManageRole(role)) { toast('只有超级管理员可以分配管理员', 'warning'); return }
  const fidValue = role === 'moderator' ? Number(fid) || 0 : 0
  if (role === 'moderator' && !fidValue) { toast('请先选择版块', 'warning'); return }
  busyUids[user.uid] = true
  try { await api.admin.assignRole(user.uid, role, fidValue); toast('角色已分配', 'success'); await loadUserRoles(user) } catch (e) { handleError(e, '分配角色失败') } finally { busyUids[user.uid] = false }
}
async function revokeRole(user, role, fid = 0) {
  if (!canManageRole(role)) { toast('只有超级管理员可以撤销管理员', 'warning'); return }
  busyUids[user.uid] = true
  try { await api.admin.revokeRole(user.uid, role, role === 'moderator' ? Number(fid) || 0 : 0); toast('角色已撤销', 'success'); await loadUserRoles(user) } catch (e) { handleError(e, '撤销角色失败') } finally { busyUids[user.uid] = false }
}
async function adjustCredits(user) {
  const form = ensureCreditForm(user.uid)
  const delta = Number(form.delta)
  if (!Number.isInteger(delta) || delta === 0) { toast('请输入非零整数', 'warning'); return }
  busyUids[user.uid] = true
  try { const data = await api.admin.adjustCredits(user.uid, delta, form.remark); user.credits = Number(data?.credits ?? (Number(user.credits) || 0) + delta); form.delta = 0; form.remark = ''; toast('积分已调整', 'success') } catch (e) { handleError(e, '积分调整失败') } finally { busyUids[user.uid] = false }
}
async function loadGuestbook(markRead = false) {
  guestbookLoading.value = true
  try {
    const data = await api.admin.guestbookMessages({
      q: guestbookQuery.value.trim(),
      page: guestbookPage.value,
      limit: pageSize,
      mark_read: markRead ? 1 : 0,
    })
    guestbookList.value = data?.list || []
    guestbookTotal.value = Number(data?.total || 0)
    guestbookPageCount.value = Number(data?.page_count || 1)
    guestbookPage.value = Number(data?.page || guestbookPage.value)
    guestbookSelected.value = []
  } catch (e) {
    handleError(e, '反馈列表加载失败')
  } finally {
    guestbookLoading.value = false
  }
}
function searchGuestbook() {
  guestbookPage.value = 1
  loadGuestbook(false)
}
function toggleGuestbookAll() {
  guestbookSelected.value = guestbookAllSelected.value ? [] : guestbookList.value.map((r) => r.id)
}
function goGuestbookPage(page) {
  guestbookPage.value = page
  loadGuestbook(false)
}
async function deleteSelectedGuestbook() {
  const ids = guestbookSelected.value.map(Number).filter((n) => n > 0)
  if (!ids.length) return
  if (!window.confirm(`确定删除选中的 ${ids.length} 条留言吗？此操作不可恢复。`)) return
  guestbookDeleting.value = true
  try {
    const data = await api.admin.guestbookDelete(ids)
    toast(`已删除 ${data?.deleted ?? ids.length} 条留言`, 'success')
    await loadGuestbook(false)
  } catch (e) {
    handleError(e, '批量删除失败')
  } finally {
    guestbookDeleting.value = false
  }
}

watch(activePanel, (panel) => {
  if (panel === 'rateLimit') loadRateLimitSettings()
  if (panel === 'sitemap') loadSitemapStatus()
  if (panel === 'guestbook') {
    guestbookPage.value = 1
    loadGuestbook(true)
  }
})
let refreshTickCount = 0
onMounted(() => {
  siteStore.load().catch(() => {})
  checkAdmin()
  // 看板设置页激活时：每秒走倒计时，每 15 秒向后台拉一次真实刷新状态。
  setInterval(() => {
    if (activePanel.value !== 'dashboard') return
    if (dashboardRefresh.next_refresh_in > 0) dashboardRefresh.next_refresh_in -= 1
    refreshTickCount += 1
    if (refreshTickCount % 15 === 0) loadDashboardRefreshStatus()
  }, 1000)
})
</script>

<style scoped>
.admin-page { padding: 20px 12px 32px; }
.admin-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 18px; margin-bottom: 12px; }
.admin-head h2 { margin: 0 0 6px; font-size: 18px; }
.admin-tip { margin: 0; font-size: 13px; color: var(--color-text-secondary); }
.permission-card, .loading-card { padding: 28px 20px; text-align: center; }
.inline-check { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--color-text-secondary); cursor: pointer; }
.permission-card h3 { margin: 0 0 10px; font-size: 16px; }
.permission-card p { margin: 0 0 14px; font-size: 13px; color: var(--color-text-secondary); }
.text-link { color: var(--color-primary); font-size: 13px; }
.admin-layout { display: flex; gap: 14px; align-items: flex-start; }
.admin-sidebar { width: 220px; flex-shrink: 0; padding: 12px 0; }
.side-group + .side-group { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--color-border-light); }
.side-title { padding: 4px 16px; font-size: 12px; font-weight: 600; color: var(--color-text-light); }
.side-item { display: block; width: 100%; text-align: left; border: none; border-left: 3px solid transparent; background: none; padding: 9px 16px; font-size: 13px; color: var(--color-text-secondary); cursor: pointer; }
.side-item:hover, .side-item.active { color: var(--color-primary); background: var(--color-primary-light); border-left-color: var(--color-primary); }
.admin-main { flex: 1; min-width: 0; }
.settings-card { padding: 14px 16px; margin-bottom: 12px; }
.settings-head { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; margin-bottom: 10px; }
.settings-head h3 { margin: 0; font-size: 14px; }
.settings-tip, .section-hint { font-size: 12px; color: var(--color-text-light); }
.settings-grid { display: flex; align-items: flex-end; gap: 12px; flex-wrap: wrap; }
.settings-field { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--color-text-secondary); }
.settings-field .small-input { width: 96px; }
.source-picker { width: 100%; display: flex; flex-direction: column; gap: 8px; margin-top: 4px; padding-top: 10px; border-top: 1px dashed var(--color-border-light); }
.source-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.refresh-row { width: 100%; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 4px; padding-top: 10px; border-top: 1px dashed var(--color-border-light); }
.source-list { display: flex; flex-direction: column; gap: 8px; padding: 8px 10px; border: 1px solid var(--color-border-light); border-radius: 4px; background: var(--color-surface-subtle); }
.source-group { flex-shrink: 0; border: 1px solid var(--color-border-light); border-radius: 4px; background: var(--color-bg-white); }
.source-group-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 7px 10px; background: var(--color-primary-light); border-bottom: 1px solid var(--color-border-light); border-radius: 3px 3px 0 0; }
.source-group-name { font-size: 13px; color: var(--color-text); }
.source-group-body { display: flex; flex-direction: column; gap: 6px; padding: 8px 10px; }
.source-forum { flex-shrink: 0; padding-left: 8px; border-left: 2px solid var(--color-border-light); }
.source-forum-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.source-forum-check { min-width: 0; }
.source-forum-name { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.source-subs { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 6px 12px; padding: 6px 0 2px 20px; }
.source-toggle { border: none; background: none; color: var(--color-primary); cursor: pointer; font-size: 12px; padding: 0 2px; }
.source-item { min-width: 0; }
.source-item span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.settings-form { display: flex; flex-direction: column; gap: 12px; }
.attach-link-form { margin-top: 16px; padding-top: 14px; border-top: 1px dashed var(--color-border-light); }
.settings-row { display: flex; flex-direction: column; gap: 6px; font-size: 13px; color: var(--color-text-secondary); }
.row-label { font-weight: 600; color: var(--color-text); }
.wide-input { width: 100%; max-width: 560px; height: 34px; border: 1px solid var(--color-border); border-radius: 4px; padding: 0 10px; background: var(--color-bg-white); box-sizing: border-box; outline: none; }
.footer-input { width: 100%; max-width: 720px; border: 1px solid var(--color-border); border-radius: 4px; padding: 8px 10px; font-size: 13px; line-height: 1.7; resize: vertical; background: var(--color-bg-white); color: var(--color-text); box-sizing: border-box; outline: none; }
.logo-tools { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.logo-file { max-width: 320px; font-size: 12px; }
.site-logo-preview img { max-height: 60px; max-width: 240px; margin-top: 10px; }
.settings-actions { display: flex; justify-content: flex-start; }
.sitemap-refresh-btn { margin-left: 10px; }
.sitemap-status { display: flex; flex-wrap: wrap; gap: 8px 18px; margin: 14px 0 8px; padding-top: 12px; border-top: 1px dashed var(--color-border-light); font-size: 12px; color: var(--color-text-secondary); }
.sitemap-links { display: flex; flex-direction: column; gap: 10px; margin: 14px 0 8px; padding-top: 12px; border-top: 1px dashed var(--color-border-light); }
.sitemap-link-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.sitemap-link-label { flex: 0 0 92px; font-size: 13px; font-weight: 600; color: var(--color-text); }
.sitemap-link-input { flex: 1; min-width: 220px; max-width: 560px; height: 32px; border: 1px solid var(--color-border); border-radius: 4px; padding: 0 10px; background: var(--color-surface-subtle); color: var(--color-text-secondary); font-size: 12px; box-sizing: border-box; outline: none; }
.sitemap-preview-link { display: inline-flex; align-items: center; padding: 5px 12px; text-decoration: none; }
.forum-status-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 13px; }
.status-open { color: var(--color-primary); }
.status-closed { color: var(--color-danger); }
.search-card { display: flex; gap: 8px; padding: 14px 16px; margin-bottom: 12px; }
.search-input, .small-input, .remark-input, .fid-select { height: 34px; border: 1px solid var(--color-border); border-radius: 4px; padding: 0 10px; font-size: 13px; outline: none; background: var(--color-bg-white); box-sizing: border-box; }
.search-input { flex: 1; }
.small-input { width: 190px; }
.remark-input { flex: 1; min-width: 180px; }
.fid-select { width: 180px; }
.primary-btn { border: none; background: var(--color-primary); color: #fff; border-radius: 4px; padding: 8px 18px; font-size: 13px; cursor: pointer; }
.plain-btn, .small-btn { border: 1px solid var(--color-border); background: var(--color-bg-white); color: var(--color-text-secondary); border-radius: 4px; font-size: 12px; cursor: pointer; }
.plain-btn { padding: 7px 16px; }
.small-btn { padding: 5px 12px; }
.primary-btn:disabled, .plain-btn:disabled, .small-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.user-list { display: flex; flex-direction: column; gap: 6px; }
.user-row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; border: 1px solid var(--color-border-light); border-radius: 4px; padding: 8px 12px; font-size: 13px; }
.user-name { font-size: 14px; }
.user-meta { font-size: 12px; color: var(--color-text-secondary); }
.user-meta.credits { color: var(--color-warning); font-weight: 600; }
.user-regdate { margin-left: auto; }
.user-pager { display: flex; align-items: center; justify-content: center; gap: 14px; padding: 14px 0 4px; }
.pager-info { font-size: 13px; color: var(--color-text-secondary); }
.btn-plain { border: 1px solid var(--color-border); background: var(--color-bg-white); color: var(--color-text-secondary); border-radius: 4px; padding: 6px 14px; font-size: 13px; cursor: pointer; }
.admin-section + .admin-section { margin-top: 14px; padding-top: 12px; border-top: 1px dashed var(--color-border-light); }
.section-title { font-size: 13px; font-weight: 600; margin-bottom: 8px; }
.role-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 5px 0; }
.role-label { width: 72px; flex-shrink: 0; font-size: 13px; color: var(--color-text-secondary); }
.role-tags { display: flex; gap: 6px; flex-wrap: wrap; }
.role-tag { display: inline-flex; align-items: center; gap: 6px; padding: 3px 8px; border-radius: 12px; background: var(--color-primary-light); color: var(--color-primary); font-size: 12px; }
.role-tag.active { font-weight: 600; }
.tag-remove { border: none; background: none; color: inherit; font-size: 12px; cursor: pointer; padding: 0; }
.credit-row { display: flex; gap: 8px; flex-wrap: wrap; }
.level-table, .tree-table, .log-table { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; }
.level-row, .tree-row, .log-row { display: flex; align-items: center; gap: 12px; font-size: 13px; }
.level-row { display: grid; grid-template-columns: 2fr 1.2fr 1fr 1fr 1fr; }
.level-row-head, .log-head { color: var(--color-text-secondary); font-weight: 600; }
.level-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.log-row { display: grid; grid-template-columns: 2fr 1fr 1.5fr 1.5fr; }
.tree-row { border: 1px solid var(--color-border-light); border-radius: 4px; padding: 6px 10px; cursor: grab; }
.tree-row.tree-child { background: var(--color-bg-light, var(--color-surface-subtle)); border-left: 3px solid var(--color-primary-light); }
.tree-row.drag-over { border-color: var(--color-primary); background: var(--color-primary-light); }
.tree-name { flex: 1; font-weight: 600; display: flex; align-items: center; gap: 4px; }
.tree-toggle { border: none; background: none; color: var(--color-primary); cursor: pointer; font-size: 12px; padding: 0 2px; }
.tree-spacer { display: inline-block; width: 16px; }
.tree-toolbar { margin-bottom: 10px; }
.new-forum-form { margin-bottom: 12px; }
.new-forum-form .small-input { width: 200px; }
.small-btn.danger { color: var(--color-danger); border-color: var(--color-danger); }
.tree-meta { font-size: 12px; color: var(--color-text-light); }
.guestbook-toolbar { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
.guestbook-toolbar .section-hint { margin: 0; flex: 1; }
.feedback-list { display: flex; flex-direction: column; gap: 8px; }
.feedback-row { display: flex; align-items: flex-start; gap: 10px; border: 1px solid var(--color-border-light); border-radius: 4px; padding: 10px 12px; }
.feedback-row > input[type='checkbox'] { margin-top: 3px; flex-shrink: 0; }
.feedback-body { flex: 1; min-width: 0; }
.feedback-meta { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 6px; }
.feedback-contact { font-size: 13px; font-weight: 600; }
.feedback-content { font-size: 13px; line-height: 1.6; white-space: pre-wrap; word-break: break-word; color: var(--color-text); }
.feedback-unread { font-size: 11px; color: #fff; background: var(--color-danger); border-radius: 10px; padding: 1px 7px; }
@media (max-width: 860px) { .admin-layout { flex-direction: column; } .admin-sidebar { width: 100%; display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; } .side-group + .side-group { margin-top: 0; padding-top: 0; border-top: none; } }
</style>