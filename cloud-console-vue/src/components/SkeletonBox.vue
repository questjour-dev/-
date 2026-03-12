<script setup>
defineProps({
  variant: {
    type: String,
    default: "card", // card, metric, list, form
    validator: (v) => ["card", "metric", "list", "form"].includes(v)
  }
});
</script>

<template>
  <!-- 卡片骨架屏 -->
  <div v-if="variant === 'card'" class="tj-skeleton-card">
    <div class="tj-skeleton-card-header">
      <Skeleton width="80px" height="12px" />
      <Skeleton width="120px" height="20px" />
    </div>
    <div class="tj-skeleton-card-body">
      <Skeleton height="14px" :lines="3" />
    </div>
  </div>

  <!-- 指标骨架屏 -->
  <div v-else-if="variant === 'metric'" class="tj-skeleton-metric">
    <Skeleton width="60px" height="12px" />
    <Skeleton width="100%" height="32px" />
    <Skeleton width="80px" height="12px" />
  </div>

  <!-- 列表骨架屏 -->
  <div v-else-if="variant === 'list'" class="tj-skeleton-list">
    <div v-for="i in 5" :key="i" class="tj-skeleton-list-item">
      <Skeleton width="40px" height="40px" rounded="50%" />
      <div class="tj-skeleton-list-content">
        <Skeleton width="70%" height="14px" />
        <Skeleton width="50%" height="12px" />
      </div>
    </div>
  </div>

  <!-- 表单骨架屏 -->
  <div v-else-if="variant === 'form'" class="tj-skeleton-form">
    <div v-for="i in 4" :key="i" class="tj-skeleton-form-field">
      <Skeleton width="60px" height="12px" />
      <Skeleton width="100%" height="40px" />
    </div>
  </div>
</template>

<style scoped>
.tj-skeleton-card {
  padding: 16px;
  border-radius: var(--tj-radius-card, 14px);
  background: var(--tj-surface, #ffffff);
  border: 1px solid var(--tj-line, #dbe3ee);
}

.tj-skeleton-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.tj-skeleton-card-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tj-skeleton-metric {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
  border-radius: var(--tj-radius-card, 14px);
  background: var(--tj-surface, #ffffff);
  border: 1px solid var(--tj-line, #dbe3ee);
}

.tj-skeleton-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tj-skeleton-list-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: var(--tj-radius-soft, 10px);
  background: var(--tj-surface, #ffffff);
  border: 1px solid var(--tj-line, #dbe3ee);
}

.tj-skeleton-list-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tj-skeleton-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
  border-radius: var(--tj-radius-card, 14px);
  background: var(--tj-surface, #ffffff);
  border: 1px solid var(--tj-line, #dbe3ee);
}

.tj-skeleton-form-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
</style>
