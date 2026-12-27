# Локальная проверка

Node.js 22+; в пакетах npm нет необходимости, Three.js загружается из локального `assets/vendor`.
В корне проекта:
```sh
node --experimental-loader ./tests/three-loader.mjs --test --test-concurrency=2 tests/*.test.mjs
```

Тесты `lodge-world-desktop` и `lodge-world-mobile` запускают фактические `createWorld` и `createSnowmobile`, в двух отдельных процессах с реальным выбором мобильной ветки. Загрузки внешних изображений/GLB заменяются заглушками; корректность файлов моделей и лицензий покрывают отдельные тесты. Для вывода измерений (траектории, доступность, свет, деформация, геометрия):
```sh
LODGE_AUDIT=1 node --experimental-loader ./tests/three-loader.mjs --test --test-concurrency=2 tests/lodge-world-{desktop,mobile}.test.mjs
```

Это интеграционные тесты геометрии/симуляции, не WebGL-скриншот и не бенчмарк FPS. В браузере по-прежнему нужно проверить рендер и живой многопользовательский сеанс.
