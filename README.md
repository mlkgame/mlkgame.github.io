# MLK.GAMES

Каталог демо-игр и сами игры. Деньги в игре ненастоящие, сервера нет.

```bash
npm install
npm run art     # собрать графику из art/ в public/assets/
npm run dev     # открыть локально
npm test        # проверить математику и правила
npm run build   # собрать сайт в dist/
```

Пуш в `main` публикует сайт на GitHub Pages.

## Где что лежит

| Папка | Что там |
| --- | --- |
| `src/site/` | Каталог, шапка, стили. Список игр: `games.ts` |
| `src/engine/` | Общее для всех краш-игр: шансы, раунд, частицы, звук |
| `src/games/sumo/` | Sumo Stack: сцена, интерфейс, настройки |
| `games/sumo-stack/` | Страница игры |
| `art/` | PNG от художницы |
| `docs/` | Список файлов и карта сцены для художницы |
| `public/rigs/sumo/` | Экспорт персонажей из Rigby2D |

`?crash=3` в адресе игры роняет башню на третьем доме: удобно, чтобы показать обрушение.

## Как сдавать графику

Полный список файлов, размеров и имён: [docs/art-guide.md](docs/art-guide.md). После добавления PNG запустить `npm run art`.

Слои сцены и точки, вокруг которых они качаются, описаны в `LAYERS` в `src/games/sumo/config.ts`.
Сумоист: одна картинка `art/sumo{m}/sumo.png`, движения описаны в `src/games/sumo/wrestler.ts`.
Панда: `art/sumo{m}/panda.png`, движения в `src/games/sumo/panda.ts`. Общая часть (картинка на гибкой сетке): `src/engine/puppet.ts`.
Персонажи из Rigby2D, если появятся: `sumo.skel`, `sumo.atlas`, `sumo.png` в `public/rigs/sumo/`. Загрузка: `loadRig('sumo', 'idle')`.
PSD, Figma и `.rigby` в репозиторий не попадают: он публичный.

Временное сейчас: `scene.png` цельный (фонарь вырезан из него), части дома вырезаны из него, листья и обломки нарисованы кодом.

Звуки рисует код, аудиофайлов нет: рецепты в `src/games/sumo/sounds.ts`, инструменты в `src/engine/synth.ts`, проигрывание в `src/engine/sound.ts`.

Координаты огня, фонарей и башни лежат в `src/games/sumo/config.ts`.
