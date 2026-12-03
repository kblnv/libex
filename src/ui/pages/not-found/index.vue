<script setup lang="ts">
import { t } from '@/ui/shared/i18n'
import { AppButton } from '@/ui/shared/ui-kit/app-button'
import { AppEmptyState } from '@/ui/shared/ui-kit/app-empty-state'
import { PageHeader } from '@/ui/shared/ui-kit/page-header'
</script>

<template>
  <PageHeader :title="t('notFound.title')" />
  <AppEmptyState>
    <AppButton to="/">{{ t('notFound.toHome') }}</AppButton>
  </AppEmptyState>
</template>
