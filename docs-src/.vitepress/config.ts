import path from 'path';
import { defineConfig } from 'vitepress';
import { vitepressDemoPlugin } from 'vitepress-demo-plugin';
import llmstxt from 'vitepress-plugin-llms';
import { enConfig } from './src/config/en';
import { zhConfig } from './src/config/zh';
import { jaConfig } from './src/config/ja';
import { koConfig } from './src/config/ko';

// https://vitepress.dev/reference/site-config
export default defineConfig({
    base: '/stk-table-vue',
    title: 'StkTableVue',
    lastUpdated: true,
    // 关闭 useDark 默认的全局 transition:none 注入，否则会一并禁用表格主题过渡
    appearance: {
        initialValue: 'dark',
        disableTransition: false,
    },
    vite: {
        plugins: [llmstxt()],
        server: {
            host: '0.0.0.0',
        },
    },
    // VitePress 通过顶层 `vue` 字段（userConfig.vue）创建其内部的 @vitejs/plugin-vue。
    // 默认情况下 compilerOptions.isCustomElement 为 undefined，会遮蔽编译器默认函数，
    // 导致 Vapor 模式下 compiler-vapor 报 "isCustomElement is not a function"。
    // 显式提供一个函数以修复。
    vue: {
        template: {
            compilerOptions: {
                isCustomElement: () => false,
            },
        },
    },
    head: [['link', { rel: 'icon', type: 'image/svg+xml', href: '/stk-table-vue/assets/logo.svg' }]],
    themeConfig: {
        logo: '/assets/logo.svg',
        search: {
            provider: 'local',
        },
    },
    locales: {
        root: {
            label: '中文',
            ...zhConfig,
        },
        en: {
            label: 'English',
            ...enConfig,
        },
        ja: {
            label: '日本語',
            ...jaConfig,
        },
        ko: {
            label: '한국어',
            ...koConfig,
        },
    },
    markdown: {
        config(md) {
            md.use(vitepressDemoPlugin, {
                demoDir: path.resolve(__dirname, '../../docs-demo'),
                locale: {
                    zh: 'zh-CN',
                    'en': 'en-US',
                    'ja': 'ja-JP',
                    'ko': 'ko-KR'
                },
            });
        },
    },
});
