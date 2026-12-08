import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import path from 'node:path';
import pkg from './package.json';
import banner from 'vite-plugin-banner';

/**
 * Web Component 产物构建配置。
 *
 * 与 vite.config.ts 的关键差异（见 openspec design.md D4）：
 * - 不 external `vue`：Vue 运行时打入产物，使 `<stk-table>` 在非 Vue 宿主中零依赖可用；
 * - 不产出独立 CSS：样式在入口以 `?inline` 编译为字符串，交给 `defineCustomElement` 的 `styles`；
 * - 不使用 vite-plugin-dts：类型声明为手写 `lib-wc/stk-table-wc.d.ts`（见 D5）。
 */
export default defineConfig({
    // Vite 在 lib 模式下会保留 `process.env.NODE_ENV` 交由消费方打包器替换（Vue 产物需要此行为以便 tree-shake）。
    // WC 产物面向浏览器直连，运行时无 `process`，必须在此定死为 production：既消除 ReferenceError，也顺带剥离 Vue 开发期分支。
    define: {
        'process.env.NODE_ENV': JSON.stringify('production'),
    },
    build: {
        minify: false,
        outDir: path.join('./lib-wc'),
        // lib-wc/ 内含**手写并入库**的 stk-table-wc.d.ts，清空输出目录会把它一起删掉
        emptyOutDir: false,
        target: ['chrome84'],
        cssCodeSplit: false,
        lib: {
            entry: path.join('./src/wc/index.ts'),
            formats: ['es'],
        },
        rollupOptions: {
            output: {
                entryFileNames: 'stk-table-wc.js',
                chunkFileNames: '[name].js',
            },
        },
    },
    resolve: {
        alias: {
            '@': path.resolve('src'),
        },
    },
    plugins: [
        vue(),
        banner(
            [
                '/**',
                ` * name: ${pkg.name}/web-component`,
                ` * version: v${pkg.version}`,
                ` * description: ${pkg.description}`,
                ` * author: ${pkg.author}`,
                ` * homepage: ${pkg.homepage}`,
                ` * license: ${pkg.license}`,
                ' */',
            ].join('\n'),
        ),
    ],
});
