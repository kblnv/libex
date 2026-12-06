import { atom } from 'nanostores'
import type { MdWords } from '@/domain/data'

export type Locale = 'ru' | 'en'

export const localeStore = atom<Locale>(initialLocale())

if (typeof document !== 'undefined') document.documentElement.lang = localeStore.get()

function initialLocale(): Locale {
  if (typeof localStorage === 'undefined') return 'en'
  const stored = localStorage.getItem('app-locale')
  return stored === 'en' || stored === 'ru' ? stored : 'en'
}

export function setLocale(locale: Locale): void {
  localeStore.set(locale)
  if (typeof localStorage !== 'undefined') localStorage.setItem('app-locale', locale)
  if (typeof document !== 'undefined') document.documentElement.lang = locale
}

type Params = Record<string, string | number | undefined>
type MessageValue = string | ((params: Params) => string)

const ru = {
  'tab.home': 'Главная',
  'tab.workouts': 'Тренировки',
  'tab.exercises': 'Упражнения',
  'tab.settings': 'Настройки',

  'nav.breadcrumbs': 'Навигация',

  'notFound.title': 'Страница не найдена',

  'notFound.toHome': 'На главную',

  'boot.storageError': 'Хранилище недоступно — данные не открылись. Проверьте, что браузер не в приватном режиме, и попробуйте снова.',
  'boot.reload': 'Обновить',

  'update.available': 'Доступна новая версия приложения',
  'update.apply': 'Установить',

  'offline.badge': 'Нет сети — данные сохраняются локально',

  'edit.leaveTitle': 'Не сохранять изменения?',
  'edit.leaveHint': 'Правки тренировки ещё не сохранены — при уходе они потеряются.',
  'edit.leaveHintExercise': 'Правки упражнения ещё не сохранены — при уходе они потеряются.',
  'edit.leaveConfirm': 'Уйти',

  'home.dayEmpty': 'На этот день тренировок нет',
  'home.done': (p) => (p.minutes === undefined ? '✓' : `✓ ${p.minutes} мин`),
  'home.pending': 'запланирована',
  'home.markDone': 'Отметить выполненной',
  'home.unmark': 'Убрать отметку',
  'home.unmarkTitle': 'Убрать отметку о выполнении?',
  'home.unmarkHint': 'Запись о тренировке исчезнет из истории. Действие необратимо.',
  'home.week': 'Неделя',
  'home.weekPrev': 'Предыдущая неделя',
  'home.weekNext': 'Следующая неделя',
  'home.monthView': 'Календарь месяца',
  'home.monthPrev': 'Предыдущий месяц',
  'home.monthNext': 'Следующий месяц',
  'home.today': 'Сегодня',
  'home.legendDone': 'выполнено',
  'home.legendPlanned': 'запланирована',
  'home.cellDone': '{date}, есть выполненная тренировка',
  'home.cellPlanned': '{date}, запланирована тренировка',
  'home.weekCount': (p) =>
    `${p.n} ${pluralRu(Number(p.n), 'тренировка', 'тренировки', 'тренировок')} за неделю`,
  'home.weekTime': (p) => `${p.n} ${pluralRu(Number(p.n), 'минута', 'минуты', 'минут')} за неделю`,
  'home.monthCount': (p) =>
    `${p.n} ${pluralRu(Number(p.n), 'тренировка', 'тренировки', 'тренировок')} за месяц`,
  'home.monthTime': (p) => `${p.n} ${pluralRu(Number(p.n), 'минута', 'минуты', 'минут')} за месяц`,
  'home.streak': (p) => `серия ${p.n} ${pluralRu(Number(p.n), 'день', 'дня', 'дней')}`,

  'settings.title': 'Настройки',
  'settings.language': 'Язык',
  'settings.install': 'Установка',
  'settings.installAction': 'Установить приложение',

  'workouts.title': 'Тренировки',
  'workouts.add': 'Добавить',
  'workouts.empty': 'Пока нет тренировок',
  'workouts.search': 'Поиск',
  'workouts.searchEmpty': 'Ничего не найдено',
  'workouts.noSchedule': 'Без расписания',
  'workouts.exerciseCount': (p) => `${p.n} ${pluralRu(Number(p.n), 'упражнение', 'упражнения', 'упражнений')}`,
  'workouts.deleteTitle': 'Удалить тренировку?',
  'workouts.deleteHint': 'История выполнений сохранится.',
  'workouts.deleteFailed': 'Не удалось удалить тренировку',
  'workouts.duplicate': 'Дублировать',
  'workouts.duplicateName': (p) => `${p.name} (копия)`,
  'workouts.pin': 'Закрепить',
  'workouts.unpin': 'Открепить',
  'detail.view': 'Просмотр',
  'detail.edit': 'Редактирование',
  'detail.menu': 'Дополнительно',
  'detail.history': 'История',
  'detail.planned': 'Плановая длительность',
  'detail.plannedMinutes': (p) => `~${p.n} ${pluralRu(Number(p.n), 'минута', 'минуты', 'минут')}`,

  'edit.workout.new': 'Новая тренировка',
  'edit.workout.existing': 'Редактировать тренировку',
  'edit.name': 'Название',
  'edit.namePlaceholder': 'Например, силовая',
  'edit.slots': 'Упражнения',
  'edit.slotsEmptyHint': 'Добавьте упражнение из библиотеки',
  'edit.addSlot': 'Добавить упражнение',
  'edit.slotsLibraryHint': 'Сначала добавьте упражнения в',
  'edit.libraryLink': 'библиотеку',
  'edit.schedule': 'Расписание',
  'edit.scheduleHint': 'Без выбранных дней тренировка не попадает в расписание',
  'edit.save': 'Сохранить',
  'edit.enterName': 'Введите название',
  'edit.slotError': 'Укажите повторения или секунды',
  'edit.restError': 'Укажите отдых 0 или больше',
  'edit.delete': 'Удалить',
  'edit.saveFailed': 'Не удалось сохранить тренировку',

  'slot.title': (p) => `Упражнение ${p.n}`,
  'slot.moveUp': 'Переместить выше',
  'slot.moveDown': 'Переместить ниже',
  'slot.remove': 'Удалить',
  'slot.exercise': 'Упражнение',
  'slot.sets': 'Подходы',
  'slot.secondsMode': 'В секундах',
  'slot.seconds': 'Секунды',
  'slot.reps': 'Повторения',
  'slot.rest': 'Отдых, сек',

  'exercises.title': 'Упражнения',
  'exercises.add': 'Добавить',
  'exercises.namePlaceholder': 'Например, приседания',
  'exercises.empty': 'Пока нет упражнений',
  'exercises.search': 'Поиск',
  'exercises.searchEmpty': 'Ничего не найдено',
  'exercises.new': 'Новое упражнение',
  'exercises.existing': 'Редактировать упражнение',
  'exercises.notFound': 'Упражнение не найдено',
  'exercises.emptyHint': 'Описание и фото не добавлены',
  'exercises.usageCount': (p) =>
    `${p.n} ${pluralRu(Number(p.n), 'выполнение', 'выполнения', 'выполнений')}`,
  'exercises.lastDone': 'последний раз',
  'exercises.trend': 'За последние 6 недель',
  'exercises.inWorkouts': 'В тренировках',
  'exercises.toLibrary': 'К библиотеке',
  'exercises.description': 'Описание',
  'exercises.descriptionPlaceholder': 'Техника, заметки',
  'exercises.photo': 'Фото',
  'exercises.photoLinkLabel': 'Ссылка на изображение',
  'exercises.video': 'Видео',
  'exercises.watchVideo': 'Смотреть видео',
  'exercises.videoLinkLabel': 'Ссылка на видео',
  'exercises.removePhoto': 'Убрать фото',
  'exercises.saveFailed': 'Не удалось сохранить упражнение',
  'exercises.deleteFailed': 'Не удалось удалить упражнение',
  'exercises.duplicate': 'Дублировать',
  'exercises.duplicateName': (p) => `${p.name} (копия)`,
  'exercises.deleteTitle': 'Удалить упражнение?',
  'exercises.deleteHint': (p) =>
    `Упражнение «${p.name}» уберут из всех тренировок. История выполнений сохранится.`,
  'exercises.deleteUsedIn': (p) => `Сейчас входит в: ${p.names}`,

  'run.notFound': 'Тренировка не найдена',
  'run.toWorkouts': 'К тренировкам',
  'run.fallbackTitle': 'Тренировка',
  'run.empty': 'В тренировке нет упражнений',
  'run.exerciseRemoved': 'Упражнение удалено',
  'run.paramsSeconds': (p) => `${p.sets} × ${p.value} сек`,
  'run.paramsReps': (p) => `${p.sets} × ${p.value}`,
  'run.setsProgress': (p) => `${p.done} из ${p.total}`,
  'run.skip': 'Пропустить',
  'run.skipped': 'пропущено',
  'run.rest': (p) => `отдых ${p.value} сек`,
  'run.video': 'видео',
  'run.restNow': 'Отдых',
  'run.next': (p) => `дальше: ${p.name}`,
  'run.extend': '+30 сек',
  'run.shorten': '−30 сек',
  'run.pause': 'Пауза',
  'run.resume': 'Продолжить',
  'run.markSlot': 'Отметить выполненным',
  'run.progress': (p) => `${p.done} из ${p.total}`,
  'run.allDone': 'Все упражнения выполнены — можно завершать',
  'run.planned': (p) => `план ~${p.n} ${pluralRu(Number(p.n), 'минута', 'минуты', 'минут')}`,
  'run.remaining': (p) => `осталось ~${p.n} ${pluralRu(Number(p.n), 'минута', 'минуты', 'минут')}`,
  'run.last': (p) => `прошлый раз ${p.date} · ${p.mark}`,
  'run.start': 'Начать тренировку',
  'run.finish': 'Завершить',
  'run.cancel': 'Отменить тренировку',
  'run.cancelTitle': 'Отменить тренировку?',
  'run.cancelHint': 'Секундомер остановится, отметки и время не сохранятся в историю.',
  'run.overwriteTitle': 'Начать другую тренировку?',
  'run.overwriteHint': 'Идёт тренировка «{name}» — её секундомер, отметки и отдых будут потеряны.',
  'run.overwriteConfirm': 'Начать новую',
  'run.finished': 'Тренировка записана',
  'run.again': 'Ещё раз',
  'run.finishedTime': (p) =>
    `Тренировка записана · ${p.n} ${pluralRu(Number(p.n), 'минута', 'минуты', 'минут')}`,
  'run.ongoing': (p) => `Идёт: ${p.name}`,
  'run.return': 'Вернуться',

  'assign.cancel': 'Отмена',

  'data.title': 'Данные',
  'data.export': 'Экспорт',
  'data.exportZipTitle': 'Архив (ZIP)',
  'data.exportZipHint': 'Полный снимок приложения: используется для полного восстановления всех данных',
  'data.exportMdTitle': 'Markdown',
  'data.exportMdHint': 'Текстовое описание тренировок',
  'data.usage': (p) => `Занято ${p.n} МБ в хранилище браузера`,
  'data.import': 'Импорт',
  'data.exportFailed': 'Не удалось экспортировать данные',
  'data.importFailed': 'Не удалось импортировать данные',
  'data.importConfirm': 'Заменить данные?',
  'data.importConfirmHint': 'Импорт удалит текущие упражнения, тренировки и историю и запишет данные из файла.',
  'data.importCounts': (p) =>
    `В файле: ${p.exercises} ${pluralRu(Number(p.exercises), 'упражнение', 'упражнения', 'упражнений')}, ${p.workouts} ${pluralRu(Number(p.workouts), 'тренировка', 'тренировки', 'тренировок')}, ${p.executions} ${pluralRu(Number(p.executions), 'выполнение', 'выполнения', 'выполнений')}`,
  'data.imported': (p) =>
    `Данные заменены: ${p.exercises} ${pluralRu(Number(p.exercises), 'упражнение', 'упражнения', 'упражнений')}, ${p.workouts} ${pluralRu(Number(p.workouts), 'тренировка', 'тренировки', 'тренировок')}, ${p.executions} ${pluralRu(Number(p.executions), 'выполнение', 'выполнения', 'выполнений')}`,
  'data.reset': 'Сбросить все данные',
  'data.resetHint': 'Все данные будут удалены. Действие необратимо.',
  'data.resetDone': 'Данные удалены',
  'data.resetFailed': 'Не удалось сбросить данные',

  'photo.previewAlt': 'Предпросмотр фото',
  'photo.zoom': 'Увеличить фото',
  'photo.close': 'Закрыть',
  'photo.replace': 'Заменить фото',
  'photo.pick': 'Выбрать файл',
  'photo.processing': 'Обработка…',
  'photo.failed': 'Не удалось обработать фото',
} satisfies Record<string, MessageValue>

export type MessageKey = keyof typeof ru

const en: Record<MessageKey, MessageValue> = {
  'tab.home': 'Home',
  'tab.workouts': 'Workouts',
  'tab.exercises': 'Exercises',
  'tab.settings': 'Settings',

  'nav.breadcrumbs': 'Navigation',

  'notFound.title': 'Page not found',
  'notFound.toHome': 'To home',

  'boot.storageError': 'Storage is unavailable — your data did not load. Make sure the browser is not in private mode, then try again.',
  'boot.reload': 'Reload',

  'update.available': 'A new version of the app is available',
  'update.apply': 'Install',

  'offline.badge': 'No network — data is saved locally',

  'edit.leaveTitle': 'Discard changes?',
  'edit.leaveHint': 'Workout edits are not saved yet — leaving now loses them.',
  'edit.leaveHintExercise': 'Exercise edits are not saved yet — leaving now loses them.',
  'edit.leaveConfirm': 'Leave',

  'home.dayEmpty': 'No workouts on this day',
  'home.done': (p) => (p.minutes === undefined ? '✓' : `✓ ${p.minutes} min`),
  'home.pending': 'planned',
  'home.markDone': 'Mark done',
  'home.unmark': 'Remove mark',
  'home.unmarkTitle': 'Remove the execution mark?',
  'home.unmarkHint': 'The workout record will disappear from history. This cannot be undone.',
  'home.week': 'Week',
  'home.weekPrev': 'Previous week',
  'home.weekNext': 'Next week',
  'home.monthView': 'Month calendar',
  'home.monthPrev': 'Previous month',
  'home.monthNext': 'Next month',
  'home.today': 'Today',
  'home.legendDone': 'done',
  'home.legendPlanned': 'planned',
  'home.cellDone': '{date}, workout completed',
  'home.cellPlanned': '{date}, workout scheduled',
  'home.weekCount': (p) => `${p.n} ${Number(p.n) === 1 ? 'workout' : 'workouts'} this week`,
  'home.weekTime': (p) => `${p.n} ${Number(p.n) === 1 ? 'minute' : 'minutes'} this week`,
  'home.monthCount': (p) => `${p.n} ${Number(p.n) === 1 ? 'workout' : 'workouts'} this month`,
  'home.monthTime': (p) => `${p.n} ${Number(p.n) === 1 ? 'minute' : 'minutes'} this month`,
  'home.streak': (p) => `${p.n} ${Number(p.n) === 1 ? 'day' : 'days'} streak`,

  'settings.title': 'Settings',
  'settings.language': 'Language',
  'settings.install': 'Install',
  'settings.installAction': 'Install the app',

  'workouts.title': 'Workouts',
  'workouts.add': 'Add',
  'workouts.empty': 'No workouts yet',
  'workouts.search': 'Search',
  'workouts.searchEmpty': 'Nothing found',
  'workouts.noSchedule': 'Unscheduled',
  'workouts.exerciseCount': (p) => `${p.n} ${p.n === 1 ? 'exercise' : 'exercises'}`,
  'workouts.deleteTitle': 'Delete workout?',
  'workouts.deleteHint': 'Execution history is kept.',
  'workouts.deleteFailed': 'Failed to delete the workout',
  'workouts.duplicate': 'Duplicate',
  'workouts.duplicateName': (p) => `${p.name} (copy)`,
  'workouts.pin': 'Pin',
  'workouts.unpin': 'Unpin',
  'detail.view': 'View',
  'detail.edit': 'Edit',
  'detail.menu': 'More',
  'detail.history': 'History',
  'detail.planned': 'Planned duration',
  'detail.plannedMinutes': (p) => `~${p.n} ${Number(p.n) === 1 ? 'minute' : 'minutes'}`,

  'edit.workout.new': 'New workout',
  'edit.workout.existing': 'Edit workout',
  'edit.name': 'Name',
  'edit.namePlaceholder': 'e.g. Strength',
  'edit.slots': 'Exercises',
  'edit.slotsEmptyHint': 'Add an exercise from the library',
  'edit.addSlot': 'Add exercise',
  'edit.slotsLibraryHint': 'First add exercises to the',
  'edit.libraryLink': 'library',
  'edit.schedule': 'Schedule',
  'edit.scheduleHint': 'Without selected days the workout stays out of the schedule',
  'edit.save': 'Save',
  'edit.enterName': 'Enter a name',
  'edit.slotError': 'Set reps or seconds',
  'edit.restError': 'Rest must be 0 or more',
  'edit.delete': 'Delete',
  'edit.saveFailed': 'Failed to save the workout',

  'slot.title': (p) => `Exercise ${p.n}`,
  'slot.moveUp': 'Move up',
  'slot.moveDown': 'Move down',
  'slot.remove': 'Remove',
  'slot.exercise': 'Exercise',
  'slot.sets': 'Sets',
  'slot.secondsMode': 'In seconds',
  'slot.seconds': 'Seconds',
  'slot.reps': 'Reps',
  'slot.rest': 'Rest, sec',

  'exercises.title': 'Exercises',
  'exercises.add': 'Add',
  'exercises.namePlaceholder': 'e.g. Squats',
  'exercises.empty': 'No exercises yet',
  'exercises.search': 'Search',
  'exercises.searchEmpty': 'Nothing found',
  'exercises.new': 'New exercise',
  'exercises.existing': 'Edit exercise',
  'exercises.notFound': 'Exercise not found',
  'exercises.emptyHint': 'No description or photo yet',
  'exercises.usageCount': (p) => `${p.n} ${Number(p.n) === 1 ? 'time' : 'times'}`,
  'exercises.lastDone': 'last',
  'exercises.trend': 'Last 6 weeks',
  'exercises.inWorkouts': 'In workouts',
  'exercises.toLibrary': 'To library',
  'exercises.description': 'Description',
  'exercises.descriptionPlaceholder': 'Technique, notes',
  'exercises.photo': 'Photo',
  'exercises.photoLinkLabel': 'Image URL',
  'exercises.video': 'Video',
  'exercises.watchVideo': 'Watch video',
  'exercises.videoLinkLabel': 'Video URL',
  'exercises.removePhoto': 'Remove photo',
  'exercises.saveFailed': 'Failed to save the exercise',
  'exercises.deleteFailed': 'Failed to delete the exercise',
  'exercises.duplicate': 'Duplicate',
  'exercises.duplicateName': (p) => `${p.name} (copy)`,
  'exercises.deleteTitle': 'Delete exercise?',
  'exercises.deleteHint': (p) =>
    `“${p.name}” will be removed from all workouts. Execution history is kept.`,
  'exercises.deleteUsedIn': (p) => `Currently used in: ${p.names}`,

  'run.notFound': 'Workout not found',
  'run.toWorkouts': 'To workouts',
  'run.fallbackTitle': 'Workout',
  'run.empty': 'This workout has no exercises',
  'run.exerciseRemoved': 'Exercise removed',
  'run.paramsSeconds': (p) => `${p.sets} × ${p.value} sec`,
  'run.paramsReps': (p) => `${p.sets} × ${p.value}`,
  'run.setsProgress': (p) => `${p.done} of ${p.total}`,
  'run.skip': 'Skip',
  'run.skipped': 'skipped',
  'run.rest': (p) => `rest ${p.value} sec`,
  'run.video': 'video',
  'run.restNow': 'Rest',
  'run.next': (p) => `next: ${p.name}`,
  'run.extend': '+30 sec',
  'run.shorten': '−30 sec',
  'run.pause': 'Pause',
  'run.resume': 'Resume',
  'run.markSlot': 'Mark done',
  'run.progress': (p) => `${p.done} of ${p.total}`,
  'run.allDone': 'All exercises done — you can finish',
  'run.planned': (p) => `plan ~${p.n} ${Number(p.n) === 1 ? 'minute' : 'minutes'}`,
  'run.remaining': (p) => `~${p.n} ${Number(p.n) === 1 ? 'minute' : 'minutes'} left`,
  'run.last': (p) => `last time ${p.date} · ${p.mark}`,
  'run.start': 'Start workout',
  'run.finish': 'Finish',
  'run.cancel': 'Cancel workout',
  'run.cancelTitle': 'Cancel the workout?',
  'run.cancelHint': 'The stopwatch will stop; marks and elapsed time will not be saved to history.',
  'run.overwriteTitle': 'Start a different workout?',
  'run.overwriteHint': '«{name}» is running — its timer, marks and rest will be lost.',
  'run.overwriteConfirm': 'Start new',
  'run.finished': 'Workout saved',
  'run.again': 'Run again',
  'run.finishedTime': (p) =>
    `Workout saved · ${p.n} ${Number(p.n) === 1 ? 'minute' : 'minutes'}`,
  'run.ongoing': (p) => `Running: ${p.name}`,
  'run.return': 'Return',

  'assign.cancel': 'Cancel',

  'data.title': 'Data',
  'data.export': 'Export',
  'data.exportZipTitle': 'Archive (ZIP)',
  'data.exportZipHint': 'Full snapshot of the app: used to fully restore all data',
  'data.exportMdTitle': 'Markdown',
  'data.exportMdHint': 'A text description of your workouts',
  'data.usage': (p) => `${p.n} MB used in browser storage`,
  'data.import': 'Import',
  'data.exportFailed': 'Failed to export data',
  'data.importFailed': 'Failed to import data',
  'data.importConfirm': 'Replace data?',
  'data.importConfirmHint': 'Import deletes current exercises, workouts and history and replaces them with the file data.',
  'data.importCounts': (p) =>
    `In the file: ${p.exercises} ${Number(p.exercises) === 1 ? 'exercise' : 'exercises'}, ${p.workouts} ${Number(p.workouts) === 1 ? 'workout' : 'workouts'}, ${p.executions} ${Number(p.executions) === 1 ? 'execution' : 'executions'}`,
  'data.imported': (p) =>
    `Data replaced: ${p.exercises} ${Number(p.exercises) === 1 ? 'exercise' : 'exercises'}, ${p.workouts} ${Number(p.workouts) === 1 ? 'workout' : 'workouts'}, ${p.executions} ${Number(p.executions) === 1 ? 'execution' : 'executions'}`,
  'data.reset': 'Reset all data',
  'data.resetHint': 'All data will be deleted. This cannot be undone.',
  'data.resetDone': 'All data cleared',
  'data.resetFailed': 'Failed to reset data',

  'photo.previewAlt': 'Photo preview',
  'photo.zoom': 'Zoom photo',
  'photo.close': 'Close',
  'photo.replace': 'Replace photo',
  'photo.pick': 'Choose file',
  'photo.processing': 'Processing…',
  'photo.failed': 'Failed to process the photo',
}

const dictionaries: Record<Locale, Record<MessageKey, MessageValue>> = { ru, en }

export function t(key: MessageKey, params?: Params): string {
  const value = dictionaries[localeStore.get()][key]
  if (typeof value === 'function') return value(params ?? {})
  return value.replace(/\{(\w+)\}/g, (name) => String(params?.[name.slice(1, -1)] ?? name))
}

export function pluralRu(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

const WEEKDAYS: Record<Locale, readonly string[]> = {
  ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
  en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
}

export function weekdayLabel(day: number): string {
  return WEEKDAYS[localeStore.get()][day] ?? ''
}

export function weekdayLabels(): readonly string[] {
  return WEEKDAYS[localeStore.get()]
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function mdWords(): MdWords {
  const en = localeStore.get() === 'en'
  return {
    title: en ? 'libex — my workouts' : 'libex — мои тренировки',
    days: en ? 'Days:' : 'Дни:',
    dayLabels: WEEKDAYS[localeStore.get()],
    sets: (n) => `${n} ${en ? (n === 1 ? 'set' : 'sets') : pluralRu(n, 'подход', 'подхода', 'подходов')}`,
    reps: (n) => `${n} ${en ? (n === 1 ? 'rep' : 'reps') : pluralRu(n, 'повторение', 'повторения', 'повторений')}`,
    seconds: (n) => `${n} ${en ? 'sec' : pluralRu(n, 'секунда', 'секунды', 'секунд')}`,
    rest: (n) => `${en ? 'rest' : 'отдых'} ${n} ${en ? 'sec' : 'сек'}`,
  }
}
