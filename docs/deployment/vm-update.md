# Обновление League OS на рабочей ВМ

Команды рассчитаны на Bash, Docker Compose v2 и существующую установку в `/home/arman/league-os`. Они обновляют приложение. ОС, Docker, системный nginx и соседний проект `sportcheb-prod` остаются без изменений.

**Для релиза со статистикой игроков и настройкой оформления выполните шаги 1–5.** Нужны оба приложения и миграция `1797897600000-site-appearance.ts`. Она создаёт таблицу `site_appearance` с выключенным по умолчанию новогодним оформлением. Новых переменных для этой настройки нет. Для последующих правок только вёрстки есть [короткий вариант](#только-фронтенд).

До начала опубликуйте проверенный коммит в ветке, из которой обновляется ВМ. Если разработка идёт в `dev`, а ВМ использует `main`, сначала включите изменения в согласованный релиз `main`. Проверьте, что в коммит вошли новые файлы миграции, модулей, панорамы и обоих логотипов. Локальные правки через Git на сервер не попадут.

## 1. Проверить сервер и версию

С рабочего компьютера подключитесь по SSH, заменив адрес на адрес ВМ.

```bash
ssh arman@АДРЕС_ВМ
```

Дальше выполняйте блоки по очереди в одной SSH-сессии. При ошибке остановитесь и перейдите к разделу [восстановления](#если-что-то-пошло-не-так).

```bash
cd /home/arman/league-os
dc() {
  docker compose -p league-os-prod --env-file .env \
    -f infrastructure/docker/docker-compose.prod.yml "$@"
}
git status --short --branch
git branch -vv
docker compose version
docker compose ls
dc config --quiet && dc ps -a
df -h . "$HOME" /var/lib/docker
```

Убедитесь, что рабочая копия чистая, ветка правильная, а `dc ps -a` показывает действующие контейнеры лиги. У `database` и `backend` должен быть статус `healthy`. При пустом списке проверьте имя проекта и путь. Не создавайте второй проект с пустыми томами. Оставьте место для сборки и копий БД и загрузок. Если Docker хранит данные в другом каталоге, проверьте место там.

```bash
BRANCH=$(git branch --show-current) &&
  test -n "$BRANCH" &&
  OLD=$(git rev-parse HEAD) &&
  git fetch origin &&
  TARGET=$(git rev-parse --verify "origin/$BRANCH^{commit}") &&
  git merge-base --is-ancestor "$OLD" "$TARGET" || { echo 'Проверьте ветку и доступ к origin'; exit 1; }
printf 'Ветка %s\nСейчас %s\nРелиз %s\n' "$BRANCH" "$OLD" "$TARGET"
git log --oneline "$OLD..$TARGET"
git diff --stat "$OLD" "$TARGET"
git diff "$OLD" "$TARGET" -- league-os-backend/.env.example infrastructure/docker/docker-compose.prod.yml
git diff --name-status "$OLD" "$TARGET" -- league-os-backend/src/database/migrations
```

Сверьте `TARGET` с хешем выпуска. Если ветка пустая, хеши совпадают, получение кода не удалось или в списке есть посторонние изменения, остановитесь. При смене конфигурации БД, томов или переменных сначала изучите изменения. Не подменяйте серверный `.env` локальным.

## 2. Сохранить параметры отката и собрать образы

Приложение продолжает работать на предыдущих образах. Сохраните путь к каталогу копии на случай обрыва SSH.

```bash
BACKUP="$HOME/league-os-backups/$(date -u +%Y%m%dT%H%M%SZ)"
printf 'Каталог копии %s\n' "$BACKUP"
mkdir -p -m 700 "$BACKUP" &&
  install -m 600 .env "$BACKUP/.env" &&
  printf '%s\n' "$OLD" > "$BACKUP/previous.sha" &&
  printf '%s\n' "$BRANCH" > "$BACKUP/branch" &&
  printf '%s\n' "$TARGET" > "$BACKUP/release.sha"
```

Для полной версии с настройкой оформления проверьте наличие миграции в Git. Обновляйте рабочую копию только до проверенного коммита.

```bash
git cat-file -e "$TARGET:league-os-backend/src/database/migrations/1797897600000-site-appearance.ts" &&
  git merge --ff-only "$TARGET" &&
  test "$(git rev-parse HEAD)" = "$TARGET" &&
  dc config --quiet &&
  dc build migrations backend frontend &&
  dc run --rm --no-deps -T migrations npm run migration:show
```

Убедитесь, что сборка завершилась успешно. В выводе TypeORM `[X]` означает применённую миграцию, `[ ]` — ожидающую. Если ожидаются другие миграции, изучите их до остановки сайта. Команда запуска применит **все** ожидающие миграции.

## 3. Остановить запись и сделать резервную копию

Выберите время без матчей и работы с протоколами. С этого шага сайт будет недоступен до запуска фронтенда. Дождитесь окончания загрузок и фоновых операций. PostgreSQL остаётся запущенным. Архив файлов читается из тома действующего бэкенда в режиме только чтения.

```bash
API_ID=$(dc ps -q backend) &&
  test -n "$API_ID" &&
  API_IMAGE=$(docker inspect -f '{{.Image}}' "$API_ID") &&
  dc stop frontend backend
```

```bash
(
  set -e
  umask 077
  dc exec -T database sh -ec 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$BACKUP/database.dump"
  test -s "$BACKUP/database.dump"
  dc exec -T database pg_restore --list < "$BACKUP/database.dump" > "$BACKUP/database.list"
  docker run --rm --network none --volumes-from "$API_ID:ro" \
    --entrypoint tar "$API_IMAGE" -czf - -C /app/uploads . > "$BACKUP/uploads.tar.gz"
  tar -tzf "$BACKUP/uploads.tar.gz" > "$BACKUP/uploads.list"
  ls -lh "$BACKUP/database.dump" "$BACKUP/uploads.tar.gz"
  wc -l "$BACKUP/database.list" "$BACKUP/uploads.list"
)
```

Проверьте размер архивов и наличие ожидаемых таблиц и файлов в списках. Чтение оглавления дампа не заменяет пробное восстановление. Сохраните копию в защищённом хранилище вне ВМ. Каталог содержит секреты и пользовательские данные. Не отправляйте его в Git или чат.

## 4. Применить миграции и запустить сайт

```bash
dc run --rm --no-deps -T migrations &&
  dc run --rm --no-deps -T migrations npm run migration:show
```

Продолжайте только после успешного завершения обеих команд. В строке `SiteAppearance1797897600000` должна быть отметка `[X]` перед номером миграции. Одноразовые контейнеры удаляются после выхода. Проверяйте вывод команд текущего запуска. Параметр `--no-deps` ниже позволяет сохранить работающую БД и избежать повторного запуска миграций.

```bash
dc up -d --no-deps --no-build --wait --wait-timeout 150 backend &&
  dc up -d --no-deps --no-build --force-recreate frontend
```

Если установленный Compose не поддерживает `--wait`, выполните `dc up -d --no-deps --no-build backend`, дождитесь `healthy` в `dc ps backend` и только затем выполните команду запуска `frontend`. Пересоздание фронтенда обновляет адрес API для контейнерного nginx.

## 5. Проверить результат

```bash
git rev-parse HEAD
dc ps -a
dc logs --since 10m --tail 100 backend frontend
curl -fsS https://liga-dvora.ru/api/health
curl -fsS https://liga-dvora.ru/api/site-appearance
```

Проверьте хеш релиза, статус `healthy` у БД и API, запущенный фронтенд и отсутствие новых ошибок в логах. Второй запрос должен вернуть JSON с полем `newYear`. Значение `false` показывает обычный двор, `true` — зимнюю панораму.

- Откройте [главную](https://liga-dvora.ru/) на компьютере и телефоне. Проверьте карту, партнёров, логотип студии, панораму и кнопку «Наверх».
- Из футера перейдите в [таблицу](https://liga-dvora.ru/statistics) и [статистику игроков](https://liga-dvora.ru/statistics/players). Проверьте данные турнира, старые фотографии и открытие матчей.
- Под администратором откройте [Оформление сайта](https://liga-dvora.ru/dashboard/site-appearance). Сверьте текущее состояние с ответом API. Сохранять настройку для проверки не требуется.

## Только фронтенд

Используйте этот вариант **вместо шагов 2–4** после шага 1, если весь выпуск затрагивает только `league-os-frontend/`, а нужные API и миграции уже работают на ВМ. Сначала проверьте полный список файлов.

```bash
git diff --name-only "$OLD" "$TARGET"
curl -fsS https://liga-dvora.ru/api/site-appearance
```

Сохраните хеш `OLD` отдельно. Затем выполните команды и перейдите к шагу 5.

```bash
git merge --ff-only "$TARGET" &&
  test "$(git rev-parse HEAD)" = "$TARGET" &&
  dc build frontend &&
  dc up -d --no-deps --no-build frontend
```

## Если что-то пошло не так

**Не выполняйте `docker compose down -v`, очистку томов или автоматический `migration:revert`.** Откат миграции оформления удалит таблицу настроек. Не используйте корневой `docker-compose.yml` для production.

- **Сборка не прошла.** Старые контейнеры ещё работают. Проверьте `dc ps`, свободное место и первую ошибку сборки. Хеш рабочей копии уже может отличаться от работающей версии.
- **Не удалось сделать копию до запуска миграций.** Верните прежние контейнеры командой `dc start backend`, дождитесь `healthy` и выполните `dc start frontend`. Команда `start` запускает сохранённые контейнеры без пересборки. Проверьте `/api/health`.
- **Миграция завершилась ошибкой.** Сохраните текст ошибки, проверьте `dc logs --tail 100 database` и повторно выполните только `migration:show` из шага 4. Не запускайте новую версию до выяснения состояния схемы.
- **Новая версия неисправна, схема совместима со старой.** Если единственная новая миграция добавила `site_appearance`, старый код может работать с этой дополнительной таблицей. При других миграциях проверьте совместимость отдельно. Для отката кода используйте команды ниже.
- **Схема несовместима или обнаружена потеря данных.** Остановите запись, сохраните текущее состояние и проверьте восстановление дампа и файлов в отдельном окружении. Не перезаписывайте рабочую БД до согласования точки восстановления и учёта новых записей.

### После обрыва SSH

Снова перейдите в каталог проекта, определите `dc` из шага 1 и задайте `BACKUP` равным сохранённому пути. Для полного релиза восстановите параметры из файлов. Не записывайте текущий `HEAD` вместо исходного хеша.

```bash
OLD=$(cat "$BACKUP/previous.sha")
TARGET=$(cat "$BACKUP/release.sha")
BRANCH=$(cat "$BACKUP/branch")
git rev-parse HEAD
git status --short
git log -1 --oneline "$OLD"
dc ps -a
```

Если `HEAD` уже равен `TARGET`, старые контейнеры работают и шаг 3 ещё не начинался, повторите сборку и проверку миграций из конца шага 2. Если контейнеры уже остановлены, проверьте архивы и состояние миграций. Не перезаписывайте имеющиеся резервные копии и не запускайте вторую миграцию параллельно с первой.

### Откат кода

При чистой рабочей копии и подтверждённой совместимости схемы выполните откат полного релиза. Для обновления только интерфейса пропустите этот блок и используйте ранее записанный `OLD` в команде ниже.

```bash
git switch --detach "$OLD" &&
  dc build backend frontend &&
  dc up -d --no-deps --no-build --wait --wait-timeout 150 backend &&
  dc up -d --no-deps --no-build --force-recreate frontend
```

При откате только интерфейса используйте `git switch --detach "$OLD" && dc build frontend && dc up -d --no-deps --no-build frontend`. Проверьте статус, здоровье API и доступность предыдущей версии сайта. Перед следующим обновлением вернитесь на исходную ветку командой `git switch "$BRANCH"` после проверки исправленного релиза. В новой SSH-сессии восстановите имя ветки по записи в `$BACKUP/branch` или по данным шага 1.
