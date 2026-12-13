<template>
  <footer class="site-footer">
    <div class="container">
      <div class="copyright">
        <p>Copyright © 2001-2026 DiscuzX 社区. All Rights Reserved.</p>
        <p class="powered">
          Powered by <a href="https://www.discuz.net" target="_blank" rel="noopener">Discuz! X</a>
          &nbsp;|&nbsp; 前端基于 Vue 3 + Vite 重构
        </p>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  background: #fff;
  border-top: 1px solid var(--color-border);
  margin-top: 20px;
  padding: 20px 0 28px;
  text-align: center;
  color: var(--color-text-secondary);
  font-size: 12px;
}

.copyright p {
  line-height: 1.8;
}

.powered a {
  color: var(--color-primary);
}
</style>
