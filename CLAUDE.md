# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Личное local-first, mobile-first PWA для учёта домашних тренировок (Vue 3 + TypeScript + Vite + Ark UI + Dexie). Без сервера и сети: все данные в IndexedDB.

## Команды

- Dev-сервер: `npm run dev` (Vite command-lock: один dev-процесс на проект; второй запуск требует `--bypass-lock`).
- Тесты: `npm run test` (Vitest, happy-dom + fake-indexeddb).
- Один тест-файл: `npx vitest run src/<path>/<file>.test.ts`.
- Типы + сборка: `npm run build` (включает vue-tsc).
- Линт слоёв: `npm run lint:layers` (eslint `no-restricted-imports`).

## Архитектура

Направление зависимостей: `pages → ui/store → application → domain ← infra`.

- `src/domain/` — чистый TS: типы, правила, **порты** (контракты). Запрещены импорты Vue и I/O; соседние домены — только через `index.ts`.
- `src/infra/` — реализация портов над Dexie (IndexedDB), единственное место с I/O.
- `src/application/` — use cases поверх портов (`create*UseCases(repo)`).
- `src/ui/` — Vue. Сторы — nanostores атомы в `ui/store/<сущность>/`, склейка (composition root) — `ui/store/composition.ts`; компоненты подписываются через `@nanostores/vue`. Страницы: `ui/pages/<имя>/{index.vue, components/, tests/}`; общий кит — `ui/shared/ui-kit/` (AppButton, AppField, PageHeader, Icon — 8×8 битмапы в `icon-names.ts`, AppEmptyState, IconButton).

Проверка слоёв: `npm run lint:layers`; новым кодом не пробивать слои (например, `ui/store` не может импортировать `@/infra`, страницам можно).

## UI-компоненты

- При реализации и использовании UI-компонентов использовать **ark-ui MCP** (`mcp__ark-ui__*`): сначала смотреть компонент, его props и примеры там, затем применять в коде. Не выдумывать API Ark UI по памяти.
- Визуальный мир — всегда тёмная тема NothingOS: токены и правила в `docs/DESIGN.md`, не вводить новые цвета/шрифты вне токенов.

## i18n

Локали en (по умолчанию) и ru — словари в `src/ui/shared/i18n/`, переключение в настройках. Все строки UI — через `t()`, никакого текста в компонентах. Тесты фиксируют локаль `ru` через `src/test-setup.ts` (см. `vite.config.ts` → `setupFiles`).

## Импорты

- Внутри каталога — относительные `./` (один уровень).
- Между каталогами — только алиас `@/` на `src/...`, не `../../`.

## Документация

- Техническая спека — `docs/SPEC.md`; термины — `docs/GLOSSARY.md`; визуальный мир — `docs/DESIGN.md`; продуктовый контекст — `docs/PRODUCT.md`.

## Коммиты

- Английские conventional commits (`feat:`, `fix:`, `docs:`, …)