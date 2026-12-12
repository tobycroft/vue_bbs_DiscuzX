<template>
  <div class="nf-page">
    <div class="nf-box">
      <div class="nf-code">404</div>
      <p class="nf-text">页面不存在或已被移除</p>
      <router-link to="/" class="nf-home">返回首页</router-link>
    </div>
  </div>
</template>

<style scoped>
.nf-page {
  display: flex;
  justify-content: center;
  padding: 80px 12px;
}
.nf-box {
  text-align: center;
}
.nf-code {
  font-size: 88px;
  font-weight: 700;
  color: var(--color-primary);
  line-height: 1;
}
.nf-text {
  color: var(--color-text-secondary);
  margin: 16px 0 24px;
}
.nf-home {
  background: var(--color-primary);
  color: #fff;
  padding: 10px 26px;
  border-radius: 4px;
}
.nf-home:hover {
  background: var(--color-primary-dark);
  color: #fff;
}
</style>
