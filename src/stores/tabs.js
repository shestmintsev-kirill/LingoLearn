import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import common from '@/common'

export const useTabsStore = defineStore('tabs', () => {
	const $router = useRouter()
	const $route = useRoute()

	const resolveTab = (page) => (common.systemTabs.some(({ name }) => name === page) ? page : 'Home')

	const tab = ref(resolveTab($route.query?.page))
	const prevTab = ref('')

	const currentAnimationName = computed(() => {
		const prevIndex = common.systemTabs.find((el) => el.name === prevTab.value)?.index
		const presentIndex = common.systemTabs.find((el) => el.name === tab.value)?.index
		if (!prevIndex || !presentIndex) return 'fadeIn'
		return prevIndex > presentIndex ? 'slideLeft' : 'slideRight'
	})

	const showTab = (newTab) => {
		if (newTab === tab.value) return
		prevTab.value = tab.value
		tab.value = newTab
	}

	const setTab = (newTab) => {
		const location = { query: { page: newTab } }
		// A closed session is not kept in the history, otherwise "back" would start a new one
		if (tab.value === 'Cards') $router.replace(location)
		else $router.push(location)
		showTab(newTab)
	}

	// Browser and Android back buttons change only the address
	watch(
		() => $route.query?.page,
		(page) => showTab(resolveTab(page))
	)

	return {
		tab,
		prevTab,
		currentAnimationName,
		setTab
	}
})
