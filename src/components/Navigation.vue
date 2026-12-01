<template>
  <nav
    class="app-tab-bar fixed bottom-0 left-1/2 flex w-full max-w-[28rem] -translate-x-1/2 justify-around bg-zinc-900 pt-2 shadow-md"
  >
    <RouterLink
      v-for="item in items"
      :key="item.name"
      :to="{ name: item.name }"
      :aria-label="item.name"
      class="flex flex-col items-center text-sm"
      :class="
        route.name === item.name ? 'text-white font-semibold' : 'text-gray-500'
      "
    >
      <component :is="item.component" class="" />
    </RouterLink>
  </nav>
</template>

<script setup>
import { useRoute } from 'vue-router';
import {
  LayoutDashboard,
  Wallet,
  ChartSpline,
  Settings,
} from 'lucide-vue-next';

const route = useRoute();

const items = [
  { name: 'Dashboard', component: LayoutDashboard },
  { name: 'Accounts', component: Wallet },
  { name: 'Reports', component: ChartSpline },
  { name: 'Settings', component: Settings },
];
</script>
