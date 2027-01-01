# Пульс · контекст проекта

## Репозиторий

- GitHub: https://github.com/hochudeneg/pulse-time
- Основная рабочая ветка: `feature/google-calendar`
- Ветка текущей доработки: `feature/pulse-0.0.3-task-periods`
- Текущий проект: локальный трекер времени и задач для Windows и браузера.
- Версия в работе: `Пульс 0.0.3`

## Как получить проект заново

```powershell
git clone https://github.com/hochudeneg/pulse-time.git
Set-Location .\pulse-time
git checkout -B feature/google-calendar origin/feature/google-calendar
```

Если репозиторий уже клонирован:

```powershell
git fetch origin
git checkout feature/google-calendar
git pull --ff-only origin feature/google-calendar
```

Для GitHub с авторизацией используй настроенный Git Credential Manager или SSH. Пароли, токены и OAuth-файлы не записывай в этот файл и не добавляй в Git.

## Что читать после нового чата

1. Прочитать этот файл.
2. Выполнить `git status -sb` и `git log -1 --oneline`.
3. Сохранить все локальные изменения до начала работы.
4. Проверить `AGENTS.md`, если он есть в проекте или родительской папке.

## Текущая структура интерфейса

- Верхние разделы идут в порядке «Обзор персоны», «Основные задачи», «Аналитика».
- В задачах и аналитике периоды переключаются в порядке «День», «Неделя», «Месяц», «Год».
- «Обзор персоны» показывает баланс жизненных категорий и настройки профиля.
- Профиль содержит аватар, имя, фамилию, никнейм и хобби.
- Крупные задачи могут иметь вложенные задачи и дедлайн.
- В неделе задачи сгруппированы по дням, месяц показывает календарь, год показывает таблицу крупных дел.
- В приложении Windows логотип слева убран.
- F11 переключает полноэкранный режим Windows.

## Сборка и проверки

```powershell
pwsh -NoProfile -File .\build.ps1
$env:NODE_PATH="$env:USERPROFILE\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules"
node tests.cjs
node calendar-tests.cjs
```

Windows-сборка создаётся в соседней папке `Windows`, браузерная версия — в `Браузер`. Локальные данные Windows лежат в `Windows\Данные` и не должны публиковаться.
