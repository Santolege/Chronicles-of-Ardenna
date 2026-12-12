import { UI_DICT, type Locale, type UiKey } from './locales/uiDict';
import { GAME_DATA_EN } from './locales/gameDataEn';
import { GAME_DATA_UK } from './locales/gameDataUk';
import { MISSIONS_DATA_EN } from './locales/missionsDataEn';
import { MISSIONS_DATA_UK } from './locales/missionsDataUk';
import { EXTRA_DATA_EN } from './locales/extraDataEn';
import { EXTRA_DATA_UK } from './locales/extraDataUk';
import { STORY_DATA_EN } from './locales/storyDataEn';
import { STORY_DATA_UK } from './locales/storyDataUk';
import { STAGE3_MAPS_EN, STAGE3_MAPS_UK } from './locales/stage3MapsData';

export { UI_DICT, type Locale, type UiKey };

export const LOCALE_STORAGE_KEY = 'ardenna_locale_v1';

export const LOCALE_OPTIONS: ReadonlyArray<{ id: Locale; short: string; label: string }> = [
  { id: 'ru', short: 'RU', label: 'Русский' },
  { id: 'en', short: 'EN', label: 'English' },
  { id: 'uk', short: 'UK', label: 'Українська' },
];

export function parseLocale(raw: string | null | undefined): Locale | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  if (v === 'ru' || v.startsWith('ru-') || v.startsWith('ru_')) return 'ru';
  if (v === 'en' || v.startsWith('en-') || v.startsWith('en_')) return 'en';
  if (v === 'uk' || v === 'ua' || v.startsWith('uk-') || v.startsWith('uk_')) return 'uk';
  return null;
}

export function loadSavedLocale(searchOverride?: string): Locale {
  try {
    const search =
      searchOverride !== undefined
        ? searchOverride
        : typeof window !== 'undefined'
          ? window.location.search
          : '';
    if (search) {
      const params = new URLSearchParams(search);
      const fromUrl = parseLocale(params.get('lang'));
      if (fromUrl) return fromUrl;
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = parseLocale(window.localStorage.getItem(LOCALE_STORAGE_KEY));
      if (saved) return saved;
    }
  } catch {
    // Ignore storage/URL access errors in restricted environments
  }
  return 'ru';
}

export function saveLocale(locale: Locale): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    }
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export function t(
  locale: Locale,
  key: UiKey,
  vars?: Record<string, string | number>,
): string {
  const dict = UI_DICT[locale] ?? UI_DICT.ru;
  let str: string = dict[key] ?? UI_DICT.ru[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}

// ── Static runtime string overrides (elevation zones, engine feedback, tactical posture, saves) ──
const RUNTIME_STATIC_EN: Record<string, string> = {
  // Elevation zone labels
  'Низина (Ур. 0)': 'Lowland (Lv. 0)',
  'Терраса (Ур. 1)': 'Terrace (Lv. 1)',
  'Высота (Ур. 2)': 'High Ground (Lv. 2)',
  'Горный пик (Ур. 3)': 'Mountain Peak (Lv. 3)',
  'Наблюд. вышка': 'Watchtower',
  'Здание · 1-й этаж': 'Building · 1st Floor',
  'Здание · 2-й этаж': 'Building · 2nd Floor',

  // Building / ladder action labels
  'Войти в здание [F]': 'Enter Building [F]',
  'Выйти из здания [F]': 'Exit Building [F]',
  'На 2-й эт. здания [F]': 'Go to 2nd Floor [F]',
  'На 1-й эт. здания [F]': 'Go to 1st Floor [F]',
  'В ЗДАНИИ · 1-Й ЭТ.': 'INDOORS · 1ST FL.',
  'ВЫХОД НА УЛИЦУ': 'EXITED TO STREET',
  '2-Й ЭТАЖ ЗДАНИЯ · ВЫСОТА!': '2ND FLOOR · HIGH GROUND!',
  '1-Й ЭТАЖ ЗДАНИЯ': '1ST FLOOR',
  '2-Й ЭТАЖ · ВЫСОТА!': '2ND FLOOR · HIGH GROUND!',
  'СПУСК С ВЫШКИ': 'CLIMBED DOWN',

  // Weapon / gear fallback labels
  'Фугасный снаряд': 'HE Shell',
  'Луч Валькирии': 'Valkyria Beam',
  'Лучевое оружие Валькирий': 'Valkyria Beam Weapon',
  'Противотанковая граната': 'Anti-Tank Grenade',
  'Граната': 'Grenade',
  'Основное оружие': 'Primary Weapon',
  'Полевое укрытие': 'Field Cover',
  'Бочка с топливом': 'Fuel Barrel',
  'бочки с этеритом': 'Aetherite barrels',
  'бочки': 'barrels',
  'строение': 'building',
  'укрытие': 'cover',
  'укрепление': 'fortification',
  'вышка': 'watchtower',

  // Stances
  'ЛЁЖА (+42% защиты · +18% точн.)': 'PRONE (+42% DEF · +18% ACC)',
  'ПРИСЕВ (+22% защиты · +8% точн.)': 'CROUCHING (+22% DEF · +8% ACC)',
  'СТОЯ (полная скорость)': 'STANDING (full speed)',

  // Callout badges
  'ПРОМАХ': 'MISS',
  'ВЫВЕДЕН ИЗ СТРОЯ': 'INCAPACITATED',
  'УКРЫТИЕ РАЗРУШЕНО': 'COVER DESTROYED',
  'УКРЫТИЕ ПОСТРОЕНО (+БРОНЯ / +УКЛОН)': 'COVER BUILT (+ARMOR / +EVADE)',
  'ВЗРЫВ БОЧКИ · ВОРОНКА!': 'BARREL BLAST · CRATER!',
  'ВЗРЫВ БОЧКИ · ВОРОНКА! -95': 'BARREL BLAST · CRATER! -95',
  'ДЕТОНАЦИЯ БОЧКИ!': 'BARREL DETONATED!',
  'РАЗРУШЕНО!': 'DESTROYED!',
  'СМЯТО ТАНКОМ': 'CRUSHED BY TANK',
  'МИНА УСТАНОВЛЕНА': 'MINE DEPLOYED',
  'ДОП. ПАТРОНЫ · +18% УРОНА': 'EXTRA AMMO · +18% DMG',
  'НЕУЯЗВИМОСТЬ (0)': 'INVULNERABLE (0)',
  'ТЯЖ. РАНА · КРОВЬ!': 'SEVERE WOUND · BLEEDING!',
  'КРИТ. РАЗРЫВ!': 'CRIT DISMEMBERMENT!',
  'ПРИКРЫТИЕ ТОВАРИЩА +22% ЗАЩ.': 'COVERING ALLY +22% DEF',

  // AI Tactical Posture Notes
  'Стандартное построение обороны': 'Standard defensive formation',
  'Оборона штаба — выбить Арденну с нашей базы!': 'Base defense — drive Ardenna off our HQ!',
  'Перегруппировка — прикрыть и перевязать раненых!': 'Regrouping — cover and treat the wounded!',
  'Контрснайперский манёвр — в укрытия и занять высоту!': 'Counter-sniper maneuver — take cover and seize high ground!',
  'Противотанковый заслон — сосредоточить огонь по бронетехнике!': 'Anti-tank screen — concentrate fire on armor!',
  'Прорыв к тылу — захватить и удержать базу Арденны!': 'Rear breakthrough — seize and hold Ardenna’s base!',
  'Тактическое прикрытие и скоординированный огонь': 'Tactical cover and coordinated fire',

  // Defeat reasons & cheat logs
  'Танк «Эдельвейс-IV» уничтожен.': 'Tank “Edelweiss-IV” has been destroyed.',
  'Весь 7-й отряд выведен из строя.': 'The entire 7th Squad has been incapacitated.',
  '[ЧИТ] Боеспособность 7-го отряда, AP, CP и боекомплект полностью восстановлены.':
    '[CHEAT] 7th Squad HP, AP, CP, and ammo fully restored.',
  '[ЧИТ] Объявлена мгновенная победа в операции!':
    '[CHEAT] Instant operation victory declared!',

  // Engine error reasons
  'Скин танка не найден': 'Tank camouflage not found',
  'Эмблема не найдена': 'Emblem not found',
  'Запчасть не найдена': 'Part not found',
  'Боец не найден': 'Soldier not found',
  'Скин бойца не найден': 'Uniform not found',
  'Объект не найден': 'Facility not found',
  'Максимальный уровень (3)': 'Maximum level reached (3)',
  'Оружие или боец не найдены': 'Weapon or soldier not found',
  'Несовместимый класс вооружения': 'Incompatible weapon class',

  // Save labels & map labels
  'Быстрое сохранение (F5 / F9)': 'Quick Save (F5 / F9)',
  'Атлантическая Федерация': 'Atlantic Federation',
  'Княжество Арденна': 'Principality of Ardenna',
  'Восточная Империя Кронос': 'Eastern Empire of Kronos',
  'Герцогство Вальдмарк': 'Duchy of Waldmark',
  'Вольные Южные Города': 'Free Southern Cities',
  '7-й отряд Арденны': '7th Squad of Ardenna',
  'Империя Кронос': 'Empire of Kronos',
  'Арденна': 'Ardenna',
  'Кронос': 'Kronos',
  'Сектор 7': 'Sector 7',
  'Командир': 'Commander',
  'Разведчик': 'Scout',
  'Штурмовик': 'Shocktrooper',
  'Лансер (ПТ)': 'Lancer (AT)',
  'Снайпер': 'Sniper',
  'Инженер': 'Engineer',
  'Танк': 'Tank',
  'Демо-бой': 'Demo Battle',
  'Вышка': 'Watchtower',
  'Спуститься с вышки [F]': 'Climb Down [F]',
  'Ганс Шульц': 'Hans Schulz',
  // Manga scenic backdrop alt texts
  'Акварельный пейзаж долины и каменного виадука Брюль на рассвете':
    'Watercolor landscape of the Brul valley and stone viaduct at dawn',
  'Акварельная панорама старинных кварталов и ратушной площади Брюль-Града':
    'Watercolor panorama of historic quarters and town hall square in Brul-Grad',
  'Индустриальные литейные цеха и бастионы Валлена в багровых лучах заката':
    'Industrial foundries and bastions of Vallen under crimson dusk light',
  'Прибрежная гавань, утесы и боевые корабли в штормовых волнах':
    'Coastal harbor, cliffs, and warships in stormy waves',
  'Ночной хвойный лес и лунные перевалы Вердена в дымке тумана':
    'Moonlit pine forest and misty mountain passes of Verden at night',
  'Заснеженный альпийский хребет и каменные укрепления под лунным небом':
    'Snow-covered alpine ridge and stone fortifications under a moonlit sky',
  'Портовые кварталы и каменные набережные Остхавена в закатной дымке':
    'Harbor quarters and stone embankments of Osthaven in dusk haze',
  'Древние руины валькирий с сияющими кристаллами этерита среди гор':
    'Ancient Valkyria ruins with glowing aetherite crystals amidst the mountains',
  'Монументальная крепость Железного Бастиона с башнями и укреплениями':
    'Monumental Iron Bastion fortress with towers and ramparts',
  'Столичные кварталы Айзенграда под багровым небом осады':
    'Capital districts of Eisengrad beneath a crimson siege sky',
  'Палуба гигантского имперского дредноута, рассекающего штормовые волны':
    'Deck of a colossal Imperial dreadnought cutting through stormy waves',
  'Флагманский воздушный дредноут Империи над золотым морем облаков':
    'Flagship Imperial sky dreadnought sailing above a golden sea of clouds',
};

const RUNTIME_STATIC_UK: Record<string, string> = {
  // Elevation zone labels
  'Низина (Ур. 0)': 'Низина (Рів. 0)',
  'Терраса (Ур. 1)': 'Тераса (Рів. 1)',
  'Высота (Ур. 2)': 'Висота (Рів. 2)',
  'Горный пик (Ур. 3)': 'Гірський пік (Рів. 3)',
  'Наблюд. вышка': 'Спостережна вежа',
  'Здание · 1-й этаж': 'Будівля · 1-й поверх',
  'Здание · 2-й этаж': 'Будівля · 2-й поверх',

  // Building / ladder action labels
  'Войти в здание [F]': 'Увійти в будівлю [F]',
  'Выйти из здания [F]': 'Вийти з будівлі [F]',
  'На 2-й эт. здания [F]': 'На 2-й пов. будівлі [F]',
  'На 1-й эт. здания [F]': 'На 1-й пов. будівлі [F]',
  'В ЗДАНИИ · 1-Й ЭТ.': 'У БУДІВЛІ · 1-Й ПОВ.',
  'ВЫХОД НА УЛИЦУ': 'ВИХІД НА ВУЛИЦЮ',
  '2-Й ЭТАЖ ЗДАНИЯ · ВЫСОТА!': '2-Й ПОВЕРХ БУДІВЛІ · ВИСОТА!',
  '1-Й ЭТАЖ ЗДАНИЯ': '1-Й ПОВЕРХ БУДІВЛІ',
  '2-Й ЭТАЖ · ВЫСОТА!': '2-Й ПОВЕРХ · ВИСОТА!',
  'СПУСК С ВЫШКИ': 'СПУСК ІЗ ВЕЖІ',

  // Weapon / gear fallback labels
  'Фугасный снаряд': 'Фугасний снаряд',
  'Луч Валькирии': 'Промінь Валькірії',
  'Лучевое оружие Валькирий': 'Променева зброя Валькірій',
  'Противотанковая граната': 'Протитанкова граната',
  'Граната': 'Граната',
  'Основное оружие': 'Основна зброя',
  'Полевое укрытие': 'Польове укриття',
  'Бочка с топливом': 'Бочка з паливом',
  'бочки с этеритом': 'бочки з етеритом',
  'бочки': 'бочки',
  'строение': 'споруда',
  'укрытие': 'укриття',
  'укрепление': 'укріплення',
  'вышка': 'вежа',

  // Stances
  'ЛЁЖА (+42% защиты · +18% точн.)': 'ЛЕЖАЧИ (+42% захисту · +18% влучн.)',
  'ПРИСЕВ (+22% защиты · +8% точн.)': 'ПРИСІВШИ (+22% захисту · +8% влучн.)',
  'СТОЯ (полная скорость)': 'СТОЯЧИ (повна швидкість)',

  // Callout badges
  'ПРОМАХ': 'ПРОМАХ',
  'ВЫВЕДЕН ИЗ СТРОЯ': 'ВИВЕДЕНО З ЛАДУ',
  'УКРЫТИЕ РАЗРУШЕНО': 'УКРИТТЯ ЗРУЙНОВАНО',
  'УКРЫТИЕ ПОСТРОЕНО (+БРОНЯ / +УКЛОН)': 'УКРИТТЯ ЗВЕДЕНО (+БРОНЯ / +УХИЛ.)',
  'ВЗРЫВ БОЧКИ · ВОРОНКА!': 'ВИБУХ БОЧКИ · ВИРВА!',
  'ВЗРЫВ БОЧКИ · ВОРОНКА! -95': 'ВИБУХ БОЧКИ · ВИРВА! -95',
  'ДЕТОНАЦИЯ БОЧКИ!': 'ДЕТОНАЦІЯ БОЧКИ!',
  'РАЗРУШЕНО!': 'ЗРУЙНОВАНО!',
  'СМЯТО ТАНКОМ': 'ЗІМ’ЯТО ТАНКОМ',
  'МИНА УСТАНОВЛЕНА': 'МІНУ ВСТАНОВЛЕНО',
  'ДОП. ПАТРОНЫ · +18% УРОНА': 'ДОД. НАБОЇ · +18% ШКОДИ',
  'НЕУЯЗВИМОСТЬ (0)': 'НЕВРАЗЛИВІСТЬ (0)',
  'ТЯЖ. РАНА · КРОВЬ!': 'ТЯЖ. РАНА · КРОВ!',
  'КРИТ. РАЗРЫВ!': 'КРИТ. РОЗРИВ!',
  'ПРИКРЫТИЕ ТОВАРИЩА +22% ЗАЩ.': 'ПРИКРИТТЯ ТОВАРИША +22% ЗАХ.',

  // AI Tactical Posture Notes
  'Стандартное построение обороны': 'Стандартне шикування оборони',
  'Оборона штаба — выбить Арденну с нашей базы!': 'Оборона штабу — вибити Арденну з нашої бази!',
  'Перегруппировка — прикрыть и перевязать раненых!': 'Перегрупування — прикрити й перев’язати поранених!',
  'Контрснайперский манёвр — в укрытия и занять высоту!': 'Контрснайперський маневр — в укриття й зайняти висоту!',
  'Противотанковый заслон — сосредоточить огонь по бронетехнике!': 'Протитанковий заслін — зосередити вогонь по бронетехніці!',
  'Прорыв к тылу — захватить и удержать базу Арденны!': 'Прорив у тил — захопити й утримати базу Арденни!',
  'Тактическое прикрытие и скоординированный огонь': 'Тактичне прикриття та скоординований вогонь',

  // Defeat reasons & cheat logs
  'Танк «Эдельвейс-IV» уничтожен.': 'Танк «Едельвейс-IV» знищено.',
  'Весь 7-й отряд выведен из строя.': 'Увесь 7-й загін виведено з ладу.',
  '[ЧИТ] Боеспособность 7-го отряда, AP, CP и боекомплект полностью восстановлены.':
    '[ЧИТ] Боєздатність 7-го загону, AP, CP та боєкомплект повністю відновлено.',
  '[ЧИТ] Объявлена мгновенная победа в операции!':
    '[ЧИТ] Оголошено миттєву перемогу в операції!',

  // Engine error reasons
  'Скин танка не найден': 'Камуфляж танка не знайдено',
  'Эмблема не найдена': 'Емблему не знайдено',
  'Запчасть не найдена': 'Запчастину не знайдено',
  'Боец не найден': 'Бійця не знайдено',
  'Скин бойца не найден': 'Форму бійця не знайдено',
  'Объект не найден': 'Об’єкт не знайдено',
  'Максимальный уровень (3)': 'Максимальний рівень (3)',
  'Оружие или боец не найдены': 'Зброю або бійця не знайдено',
  'Несовместимый класс вооружения': 'Несумісний клас озброєння',

  // Save labels & map labels
  'Быстрое сохранение (F5 / F9)': 'Швидке збереження (F5 / F9)',
  'Атлантическая Федерация': 'Атлантична Федерація',
  'Княжество Арденна': 'Князівство Арденна',
  'Восточная Империя Кронос': 'Східна Імперія Кронос',
  'Герцогство Вальдмарк': 'Герцогство Вальдмарк',
  'Вольные Южные Города': 'Вільні Південні Міста',
  '7-й отряд Арденны': '7-й загін Арденни',
  'Империя Кронос': 'Імперія Кронос',
  'Арденна': 'Арденна',
  'Кронос': 'Кронос',
  'Сектор 7': 'Сектор 7',
  'Командир': 'Командир',
  'Разведчик': 'Розвідник',
  'Штурмовик': 'Штурмовик',
  'Лансер (ПТ)': 'Лансер (ПТ)',
  'Снайпер': 'Снайпер',
  'Инженер': 'Інженер',
  'Танк': 'Танк',
  'Демо-бой': 'Демо-бій',
  'Вышка': 'Вежа',
  'Спуститься с вышки [F]': 'Спуститися з вежі [F]',
  'Ганс Шульц': 'Ганс Шульц',
  // Manga scenic backdrop alt texts
  'Акварельный пейзаж долины и каменного виадука Брюль на рассвете':
    'Акварельний пейзаж долини та кам’яного віадука Брюль на світанку',
  'Акварельная панорама старинных кварталов и ратушной площади Брюль-Града':
    'Акварельна панорама старовинних кварталів і ратушної площі Брюль-Града',
  'Индустриальные литейные цеха и бастионы Валлена в багровых лучах заката':
    'Індустріальні ливарні цехи та бастіони Валлена у багряних променях заходу',
  'Прибрежная гавань, утесы и боевые корабли в штормовых волнах':
    'Прибережна гавань, скелі та бойові кораблі у штормових хвилях',
  'Ночной хвойный лес и лунные перевалы Вердена в дымке тумана':
    'Нічний хвойний ліс і місячні перевали Вердена в серпанку туману',
  'Заснеженный альпийский хребет и каменные укрепления под лунным небом':
    'Засніжений альпійський хребет і кам’яні укріплення під місячним небом',
  'Портовые кварталы и каменные набережные Остхавена в закатной дымке':
    'Портові квартали й кам’яні набережні Остгавена у вечірньому серпанку',
  'Древние руины валькирий с сияющими кристаллами этерита среди гор':
    'Давні руїни валькірій із сяючими кристалами етериту серед гір',
  'Монументальная крепость Железного Бастиона с башнями и укреплениями':
    'Монументальна фортеця Залізного Бастіону з вежами та укріпленнями',
  'Столичные кварталы Айзенграда под багровым небом осады':
    'Столичні квартали Айзенграда під багряним небом облоги',
  'Палуба гигантского имперского дредноута, рассекающего штормовые волны':
    'Палуба велетенського імперського дредноута, що розсікає штормові хвилі',
  'Флагманский воздушный дредноут Империи над золотым морем облаков':
    'Флагманський повітряний дредноут Імперії над золотим морем хмар',
};

const COMBINED_EN: Record<string, string> = {
  ...GAME_DATA_EN,
  ...MISSIONS_DATA_EN,
  ...EXTRA_DATA_EN,
  ...STORY_DATA_EN,
  ...STAGE3_MAPS_EN,
  ...RUNTIME_STATIC_EN,
};

const COMBINED_UK: Record<string, string> = {
  ...GAME_DATA_UK,
  ...MISSIONS_DATA_UK,
  ...EXTRA_DATA_UK,
  ...STORY_DATA_UK,
  ...STAGE3_MAPS_UK,
  ...RUNTIME_STATIC_UK,
};

const MONTHS_EN: Record<string, string> = {
  января: 'January',
  февраля: 'February',
  марта: 'March',
  апреля: 'April',
  мая: 'May',
  июня: 'June',
  июля: 'July',
  августа: 'August',
  сентября: 'September',
  октября: 'October',
  ноября: 'November',
  декабря: 'December',
};

const MONTHS_UK: Record<string, string> = {
  января: 'січня',
  февраля: 'лютого',
  марта: 'березня',
  апреля: 'квітня',
  мая: 'травня',
  июня: 'червня',
  июля: 'липня',
  августа: 'серпня',
  сентября: 'вересня',
  октября: 'жовтня',
  ноября: 'листопада',
  декабря: 'грудня',
};

const LIMB_EN: Record<string, string> = {
  'левой руки': 'left arm',
  'правой руки': 'right arm',
  'левой ноги': 'left leg',
  'правой ноги': 'right leg',
  'головы': 'head',
};

const LIMB_UK: Record<string, string> = {
  'левой руки': 'лівої руки',
  'правой руки': 'правої руки',
  'левой ноги': 'лівої ноги',
  'правой ноги': 'правої ноги',
  'головы': 'голови',
};

function translateAtom(raw: string, locale: Locale): string {
  const s = raw.trim();
  if (!s) return raw;
  const dict = locale === 'en' ? COMBINED_EN : COMBINED_UK;
  if (dict[s] !== undefined) return dict[s];
  return localizeDynamic(s, locale);
}

function translateCombatTag(tag: string, locale: Locale): string {
  const isEn = locale === 'en';
  let out = tag;
  out = out.replace(/ЛУЧ ВАЛЬКИРИИ!/g, isEn ? 'VALKYRIA BEAM!' : 'ПРОМІНЬ ВАЛЬКІРІЇ!');
  out = out.replace(/ПТ-ГРАНАТА!/g, isEn ? 'AT GRENADE!' : 'ПТ-ГРАНАТА!');
  out = out.replace(/РАДИАТОР!/g, isEn ? 'RADIATOR!' : 'РАДІАТОР!');
  out = out.replace(/ФЛАНГ!/g, isEn ? 'FLANK!' : 'ФЛАНГ!');
  out = out.replace(/ПРОМАХ/g, isEn ? 'MISS' : 'ПРОМАХ');
  return out;
}

function localizeDynamic(str: string, locale: Locale): string {
  const isEn = locale === 'en';
  const dict = isEn ? COMBINED_EN : COMBINED_UK;
  if (dict[str] !== undefined) return dict[str];

  // 1. Russian calendar dates (e.g. "14 октября 1936 г." or "14 марта 1935 г., рассвет")
  const dateM = str.match(/^(\d{1,2})\s+([А-Яа-яЁё]+)\s+(\d{4})(\s*г\.?)?(?:,\s*(.+))?$/i);
  if (dateM) {
    const [, day, monRaw, year, suffix, todRaw] = dateM;
    const mKey = monRaw.toLowerCase();
    const mon = isEn ? MONTHS_EN[mKey] : MONTHS_UK[mKey];
    if (mon) {
      const todMapEn: Record<string, string> = {
        рассвет: 'dawn',
        утро: 'morning',
        полдень: 'noon',
        вечер: 'evening',
        закат: 'dusk',
        ночь: 'night',
      };
      const todMapUk: Record<string, string> = {
        рассвет: 'світанок',
        утро: 'ранок',
        полдень: 'полудень',
        вечер: 'вечір',
        закат: 'захід сонця',
        ночь: 'ніч',
      };
      const todSuffix = todRaw
        ? `, ${isEn ? (todMapEn[todRaw.toLowerCase()] ?? translateAtom(todRaw, locale)) : (todMapUk[todRaw.toLowerCase()] ?? translateAtom(todRaw, locale))}`
        : '';
      return isEn
        ? `${day} ${mon} ${year}${todSuffix}`
        : `${day} ${mon} ${year}${suffix ? ' р.' : ''}${todSuffix}`;
    }
  }

  // 2. Save slots & metadata
  let m = str.match(/^Слот хроники #(\d+)$/);
  if (m) return isEn ? `Chronicle Slot #${m[1]}` : `Слот хроніки #${m[1]}`;

  m = str.match(/^Ячейка (\d+)$/);
  if (m) return isEn ? `Slot ${m[1]}` : `Комірка ${m[1]}`;

  m = str.match(/^Штаб 7-го отряда \(Побед:\s*(\d+)\/(\d+)\)$/);
  if (m) {
    return isEn
      ? `7th Squad HQ (Victories: ${m[1]}/${m[2]})`
      : `Штаб 7-го загону (Перемог: ${m[1]}/${m[2]})`;
  }

  m = str.match(/^Штаб-квартира Арденны \((\d+)\/(\d+) миссий\)$/);
  if (m) {
    return isEn
      ? `Ardenna HQ (${m[1]}/${m[2]} missions)`
      : `Штаб-квартира Арденни (${m[1]}/${m[2]} місій)`;
  }

  // Ladder / camp hold / combat damage compact dynamic strings
  m = str.match(/^Взобраться на «(.+?)» \[F\]$/);
  if (m) {
    return isEn
      ? `Climb “${translateAtom(m[1], locale)}” [F]`
      : `Піднятися на «${translateAtom(m[1], locale)}» [F]`;
  }

  m = str.match(/^Удерживать (\d+) х\.$/);
  if (m) return isEn ? `Hold ${m[1]} t.` : `Утримувати ${m[1]} х.`;

  m = str.match(/^Захват:\s*(\d+)\/(\d+) х\.$/);
  if (m) return isEn ? `Capture: ${m[1]}/${m[2]} t.` : `Захоплення: ${m[1]}/${m[2]} х.`;

  m = str.match(/^(.+?)\s+наносит\s+(\d+)\s+урона\s+по\s+цели\s+(.+?)\.$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} deals ${m[2]} damage to ${translateAtom(m[3], locale)}.`
      : `${translateAtom(m[1], locale)} завдає ${m[2]} шкоди цілі ${translateAtom(m[3], locale)}.`;
  }

  // 3. Engine validation messages
  m = str.match(/^Нужно (\d+) DCT и (\d+) AET$/);
  if (m) return isEn ? `Requires ${m[1]} DCT and ${m[2]} AET` : `Потрібно ${m[1]} DCT та ${m[2]} AET`;

  m = str.match(/^Достигнут максимальный ранг \((\d+)\)$/);
  if (m) return isEn ? `Maximum rank reached (${m[1]})` : `Досягнуто максимальний ранг (${m[1]})`;

  m = str.match(/^Недостаточно опыта \(нужно (\d+) EXP\)$/);
  if (m) return isEn ? `Not enough experience (need ${m[1]} EXP)` : `Недостатньо досвіду (потрібно ${m[1]} EXP)`;

  m = str.match(/^Требуется Арсенал ур\. (\d+)$/);
  if (m) return isEn ? `Requires Armory Lv. ${m[1]}` : `Потрібен Арсенал рів. ${m[1]}`;

  // 4. Floating callout labels
  m = str.match(/^СЕКРЕТ:\s*(.+)!$/);
  if (m) return isEn ? `SECRET: ${translateAtom(m[1], locale)}!` : `СЕКРЕТ: ${translateAtom(m[1], locale)}!`;

  m = str.match(/^Потенциал:\s*(.+)$/);
  if (m) return isEn ? `Potential: ${translateAtom(m[1], locale)}` : `Потенціал: ${translateAtom(m[1], locale)}`;

  m = str.match(/^ПРИКАЗ:\s*(.+)$/);
  if (m) return isEn ? `ORDER: ${translateAtom(m[1], locale)}` : `НАКАЗ: ${translateAtom(m[1], locale)}`;

  m = str.match(/^ОТРЫВ:\s*(.+)!$/);
  if (m) {
    const low = m[1].toLowerCase();
    const limb = isEn ? (LIMB_EN[low] ?? m[1]).toUpperCase() : (LIMB_UK[low] ?? m[1]).toUpperCase();
    return isEn ? `SEVERED: ${limb}!` : `ВІДРИВ: ${limb}!`;
  }

  m = str.match(/^КРОВОТЕЧЕНИЕ (-\d+)$/);
  if (m) return isEn ? `BLEEDING ${m[1]}` : `КРОВОТЕЧА ${m[1]}`;

  m = str.match(/^МИНА! (-\d+)$/);
  if (m) return isEn ? `MINE! ${m[1]}` : `МІНА! ${m[1]}`;

  m = str.match(/^Перехват (-\d+)$/);
  if (m) return isEn ? `Intercept ${m[1]}` : `Перехоплення ${m[1]}`;

  m = str.match(/^Ответ (-\d+)$/);
  if (m) return isEn ? `Counter ${m[1]}` : `Відповідь ${m[1]}`;

  m = str.match(/^РАЗДАВЛЕН ТАНКОМ! (-\d+)$/);
  if (m) return isEn ? `CRUSHED BY TANK! ${m[1]}` : `РОЗЧАВЛЕНО ТАНКОМ! ${m[1]}`;

  m = str.match(/^ТАРАН:\s*(.+) В ЩЕПКИ!$/);
  if (m) {
    return isEn
      ? `RAMMED: ${translateAtom(m[1], locale).toUpperCase()} SMASHED!`
      : `ТАРАН: ${translateAtom(m[1], locale).toUpperCase()} ВЩЕНТ!`;
  }

  m = str.match(/^\+(\d+) HP · БК$/);
  if (m) return isEn ? `+${m[1]} HP · AMMO` : `+${m[1]} HP · БК`;

  m = str.match(/^ПЕРЕВЯЗКА \+(\d+) HP$/);
  if (m) return isEn ? `BANDAGED +${m[1]} HP` : `ПЕРЕВ’ЯЗКА +${m[1]} HP`;

  m = str.match(/^(Ремкомплект|Аптечка) \+(\d+) HP$/);
  if (m) {
    const item = m[1] === 'Ремкомплект' ? (isEn ? 'Repair Kit' : 'Ремкомплект') : isEn ? 'Medkit' : 'Аптечка';
    return `${item} +${m[2]} HP`;
  }

  m = str.match(/^ПОМОЩЬ СОЮЗНИКУ \+(\d+) HP$/);
  if (m) return isEn ? `ALLY AID +${m[1]} HP` : `ДОПОМОГА СОЮЗНИКУ +${m[1]} HP`;

  m = str.match(/^БАЗА ЗАХВАЧЕНА \(2\/2\):\s*(.+)$/);
  if (m) return isEn ? `BASE CAPTURED (2/2): ${translateAtom(m[1], locale)}` : `БАЗУ ЗАХОПЛЕНО (2/2): ${translateAtom(m[1], locale)}`;

  m = str.match(/^УДЕРЖАНИЕ БАЗЫ (\d+)\/(\d+)$/);
  if (m) return isEn ? `HOLDING BASE ${m[1]}/${m[2]}` : `УТРИМАННЯ БАЗИ ${m[1]}/${m[2]}`;

  m = str.match(/^УКРЕПЛЕНИЕ НА БАЗЕ \((\d+)\/(\d+) ХОДА\)$/);
  if (m) return isEn ? `FORTIFIED ON BASE (${m[1]}/${m[2]} TURNS)` : `УКРІПЛЕННЯ НА БАЗІ (${m[1]}/${m[2]} ХОДИ)`;

  if (/^(ЛУЧ ВАЛЬКИРИИ!|ПТ-ГРАНАТА!|РАДИАТОР!|ФЛАНГ!)/.test(str)) {
    return translateCombatTag(str, locale);
  }

  // 5. Battle log sentences
  m = str.match(/^Операция «(.+?)» \((.+?)\)\.\s*(.+?)\.?$/);
  if (m) {
    const title = translateAtom(m[1], locale);
    const weather = translateAtom(m[2], locale);
    const obj = translateAtom(m[3], locale);
    return isEn ? `Operation “${title}” (${weather}). ${obj}.` : `Операція «${title}» (${weather}). ${obj}.`;
  }

  m = str.match(/^(.+?) обнаружил секрет «(.+?)»! \((.+?)\)$/);
  if (m) {
    const u = translateAtom(m[1], locale);
    const sec = translateAtom(m[2], locale);
    const bonus = translateAtom(m[3], locale);
    return isEn ? `${u} discovered secret “${sec}”! (${bonus})` : `${u} знайшов секрет «${sec}»! (${bonus})`;
  }

  m = str.match(/^Доп\. задание выполнено: «(.+?)» \(\+(\d+) DCT, \+(\d+) EXP\)!$/);
  if (m) {
    const title = translateAtom(m[1], locale);
    return isEn
      ? `Side objective completed: “${title}” (+${m[2]} DCT, +${m[3]} EXP)!`
      : `Дод. завдання виконано: «${title}» (+${m[2]} DCT, +${m[3]} EXP)!`;
  }

  m = str.match(/^(.+?) получил тяжёлое ранение с отрывом (.+?)!$/);
  if (m) {
    const u = translateAtom(m[1], locale);
    const limb = isEn ? LIMB_EN[m[2]] ?? m[2] : LIMB_UK[m[2]] ?? m[2];
    return isEn ? `${u} suffered a critical wound (${limb} severed)!` : `${u} дістав тяжке поранення з відривом ${limb}!`;
  }

  m = str.match(/^(.+?) теряет кровь \((-\d+) HP\) — требуется аптечка!$/);
  if (m) {
    const u = translateAtom(m[1], locale);
    return isEn ? `${u} is bleeding (${m[2]} HP) — medkit required!` : `${u} втрачає кров (${m[2]} HP) — потрібна аптечка!`;
  }

  m = str.match(/^(.+?): активирован потенциал «(.+?)»!$/);
  if (m) {
    const u = translateAtom(m[1], locale);
    const pot = translateAtom(m[2], locale);
    return isEn ? `${u}: Potential “${pot}” activated!` : `${u}: активовано потенціал «${pot}»!`;
  }

  m = str.match(/^(.+?) вышел из здания «(.+?)»\.$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} exited “${translateAtom(m[2], locale)}”.`
      : `${translateAtom(m[1], locale)} вийшов із будівлі «${translateAtom(m[2], locale)}».`;
  }

  m = str.match(/^(.+?) вошёл в здание «(.+?)»(.*)$/);
  if (m) {
    const u = translateAtom(m[1], locale);
    const bld = translateAtom(m[2], locale);
    return isEn
      ? `${u} entered “${bld}” (+26 armor / +24 evade · firing from windows).`
      : `${u} увійшов у будівлю «${bld}» (+26 броня / +24 ухилення · стрільба з вікон).`;
  }

  m = str.match(/^(.+?) поднялся по внутренней лестнице на 2-й этаж здания «(.+?)».*$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} climbed to the 2nd floor of “${translateAtom(m[2], locale)}” — cover & high ground advantage!`
      : `${translateAtom(m[1], locale)} піднявся внутрішніми сходами на 2-й поверх будівлі «${translateAtom(m[2], locale)}» — укриття й перевага висоти!`;
  }

  m = str.match(/^(.+?) спустился на 1-й этаж здания «(.+?)»\.$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} descended to the 1st floor of “${translateAtom(m[2], locale)}”.`
      : `${translateAtom(m[1], locale)} спустився на 1-й поверх будівлі «${translateAtom(m[2], locale)}».`;
  }

  m = str.match(/^(.+?) поднялся по лестнице на 2-й этаж \((.+?)\) — получено преимущество по высоте!$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} climbed to the upper deck (${translateAtom(m[2], locale)}) — high ground gained!`
      : `${translateAtom(m[1], locale)} піднявся драбиною на 2-й поверх (${translateAtom(m[2], locale)}) — здобуто перевагу висоти!`;
  }

  m = str.match(/^(.+?) спустился по лестнице на землю\.$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} climbed down to ground level.`
      : `${translateAtom(m[1], locale)} спустився драбиною на землю.`;
  }

  m = str.match(/^(.+?) сменил стойку:\s*(.+)\.$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} changed stance: ${translateAtom(m[2], locale)}.`
      : `${translateAtom(m[1], locale)} змінив стійку: ${translateAtom(m[2], locale)}.`;
  }

  m = str.match(/^(.+?) раздавил «(.+?)» — взрыв оставил глубокую воронку!$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} crushed “${translateAtom(m[2], locale)}” — the blast left a deep crater!`
      : `${translateAtom(m[1], locale)} розчавив «${translateAtom(m[2], locale)}» — вибух залишив глибоку вирву!`;
  }

  m = str.match(/^(.+?) протаранил деревянную постройку «(.+?)», разнеся её в щепки!$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} rammed wooden structure “${translateAtom(m[2], locale)}” to splinters!`
      : `${translateAtom(m[1], locale)} протаранив дерев’яну споруду «${translateAtom(m[2], locale)}», рознісши її на друзки!`;
  }

  m = str.match(/^(.+?) раздавил гусеницами (.+?)!$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} crushed ${translateAtom(m[2], locale)} under its treads!`
      : `${translateAtom(m[1], locale)} розчавив гусеницями ${translateAtom(m[2], locale)}!`;
  }

  m = str.match(/^(.+?) подорвался на мине \((-\d+) HP\)( и выведен из строя!|!)$/);
  if (m) {
    const u = translateAtom(m[1], locale);
    const died = m[3].includes('выведен');
    return isEn
      ? `${u} triggered a landmine (${m[2]} HP)${died ? ' and was incapacitated!' : '!'}`
      : `${u} підірвався на міні (${m[2]} HP)${died ? ' і виведений із ладу!' : '!'}`;
  }

  m = str.match(/^(.+?) выведен из строя огнём на перехват \((.+?)\)!$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} was incapacitated by interception fire (${translateAtom(m[2], locale)})!`
      : `${translateAtom(m[1], locale)} виведений із ладу вогнем на перехоплення (${translateAtom(m[2], locale)})!`;
  }

  m = str.match(/^(.+?) восстановил (.+?) \(\+(\d+) HP и боекомплект\)\.$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} repaired/healed ${translateAtom(m[2], locale)} (+${m[3]} HP & ammo).`
      : `${translateAtom(m[1], locale)} відновив ${translateAtom(m[2], locale)} (+${m[3]} HP та боєкомплект).`;
  }

  m = str.match(/^(.+?) сдетонировала, оставив воронку для укрытия пехоты!$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} detonated, leaving a crater for infantry cover!`
      : `${translateAtom(m[1], locale)} здетонувала, залишивши вирву для укриття піхоти!`;
  }

  m = str.match(/^(.+?) поражает (.+?) \((.+?)\)( — цель уничтожена!|\.)$/);
  if (m) {
    const a = translateAtom(m[1], locale);
    const tName = translateAtom(m[2], locale);
    const tags = translateCombatTag(m[3], locale);
    const killed = m[4].includes('уничтожена');
    return isEn
      ? `${a} hits ${tName} (${tags})${killed ? ' — target neutralized!' : '.'}`
      : `${a} вражає ${tName} (${tags})${killed ? ' — ціль знищено!' : '.'}`;
  }

  m = str.match(/^(.+?) промахнулся по (.+?)\.$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} missed ${translateAtom(m[2], locale)}.`
      : `${translateAtom(m[1], locale)} промахнувся по ${translateAtom(m[2], locale)}.`;
  }

  m = str.match(/^(.+?) взорвал «(.+?)» — взрыв оставил воронку.*$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} blew up “${translateAtom(m[2], locale)}” — leaving a crater (infantry cover, tank hazard)!`
      : `${translateAtom(m[1], locale)} підірвав «${translateAtom(m[2], locale)}» — вибух залишив вирву (укриття для піхоти, перешкода для танків)!`;
  }

  m = str.match(/^(.+?) разнёс «(.+?)» в щепки!$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} smashed “${translateAtom(m[2], locale)}” to splinters!`
      : `${translateAtom(m[1], locale)} розніс «${translateAtom(m[2], locale)}» на друзки!`;
  }

  m = str.match(/^(.+?) повредил «(.+?)»\.$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} damaged “${translateAtom(m[2], locale)}”.`
      : `${translateAtom(m[1], locale)} пошкодив «${translateAtom(m[2], locale)}».`;
  }

  m = str.match(/^(.+?) возвёл полевое укрытие из мешков с песком.*$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} built sandbag field cover (+18 armor & +20 evade behind cover)!`
      : `${translateAtom(m[1], locale)} звів польове укриття з мішків із піском (+18 броні та +20 ухилення за укриттям)!`;
  }

  m = str.match(/^(.+?) использовал (полевой ремкомплект|аптечку) \(\+(\d+) HP(, кровотечение остановлено)?\)\.$/);
  if (m) {
    const u = translateAtom(m[1], locale);
    const item = m[2] === 'полевой ремкомплект'
      ? isEn ? 'a field repair kit' : 'польовий ремкомплект'
      : isEn ? 'a medkit' : 'аптечку';
    const bleed = m[4] ? (isEn ? ', bleeding stopped' : ', кровотечу зупинено') : '';
    return isEn ? `${u} used ${item} (+${m[3]} HP${bleed}).` : `${u} використав ${item} (+${m[3]} HP${bleed}).`;
  }

  m = str.match(/^(.+?) зарядил дополнительные патроны.*$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} loaded extra ammo (ammo refilled, +18% damage).`
      : `${translateAtom(m[1], locale)} зарядив додаткові набої (боєкомплект поповнено, +18% до шкоди).`;
  }

  m = str.match(/^(.+?) установил противопехотную\/противотанковую мину на секторе!$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} planted an anti-personnel/anti-tank mine in the sector!`
      : `${translateAtom(m[1], locale)} встановив протипіхотну/протитанкову міну на секторі!`;
  }

  m = str.match(/^База «(.+?)» удержана 2 хода и полностью захвачена 7-м отрядом — победа!$/);
  if (m) {
    return isEn
      ? `Base “${translateAtom(m[1], locale)}” held for 2 turns and captured by the 7th Squad — Victory!`
      : `Базу «${translateAtom(m[1], locale)}» утримано 2 ходи й повністю захоплено 7-м загоном — перемога!`;
  }

  m = str.match(/^Империя удержала базу «(.+?)» 2 хода и захватила наш штаб!$/);
  if (m) {
    return isEn
      ? `The Empire held “${translateAtom(m[1], locale)}” for 2 turns and captured our HQ!`
      : `Імперія утримала базу «${translateAtom(m[1], locale)}» 2 ходи й захопила наш штаб!`;
  }

  m = str.match(/^7-й отряд удерживает базу «(.+?)» \((\d+)\/(\d+) хода до автопобеды\)!$/);
  if (m) {
    return isEn
      ? `7th Squad holds “${translateAtom(m[1], locale)}” (${m[2]}/${m[3]} turns to victory)!`
      : `7-й загін утримує базу «${translateAtom(m[1], locale)}» (${m[2]}/${m[3]} ходи до автоперемоги)!`;
  }

  m = str.match(/^ВНИМАНИЕ! Империя удерживает нашу базу «(.+?)» \((\d+)\/(\d+) хода до поражения\)!$/);
  if (m) {
    return isEn
      ? `WARNING! The Empire holds our base “${translateAtom(m[1], locale)}” (${m[2]}/${m[3]} turns until defeat)!`
      : `УВАГА! Імперія утримує нашу базу «${translateAtom(m[1], locale)}» (${m[2]}/${m[3]} ходи до поразки)!`;
  }

  m = str.match(/^(.+?) занял круговую оборону на базе «(.+?)» \(\+20% защиты · удержание (\d+)\/(\d+) хода\)\.$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} dug in at “${translateAtom(m[2], locale)}” (+20% defense · holding ${m[3]}/${m[4]} turns).`
      : `${translateAtom(m[1], locale)} зайняв кругову оборону на базі «${translateAtom(m[2], locale)}» (+20% захисту · утримання ${m[3]}/${m[4]} ходи).`;
  }

  m = str.match(/^Командирский приказ «(.+?)» исполнен \((-\d+) CP\)\.$/);
  if (m) {
    return isEn
      ? `Commander order “${translateAtom(m[1], locale)}” executed (${m[2]} CP).`
      : `Командирський наказ «${translateAtom(m[1], locale)}» виконано (${m[2]} CP).`;
  }

  m = str.match(/^Империя захватила и удержала нашу базу \((.+?)\) 2 хода подряд\.$/);
  if (m) {
    return isEn
      ? `The Empire captured and held our base (${translateAtom(m[1], locale)}) for 2 consecutive turns.`
      : `Імперія захопила й утримала нашу базу (${translateAtom(m[1], locale)}) 2 ходи поспіль.`;
  }

  m = str.match(/^Ход (\d+): Фаза Империи · Тактика:\s*(.+)$/);
  if (m) {
    return isEn
      ? `Turn ${m[1]}: Imperial Phase · Tactics: ${translateAtom(m[2], locale)}`
      : `Хід ${m[1]}: Фаза Імперії · Тактика: ${translateAtom(m[2], locale)}`;
  }

  m = str.match(/^Ход (\d+): Фаза 7-го отряда Арденны\. Очки приказов восстановлены \((\d+) CP\)\.$/);
  if (m) {
    return isEn
      ? `Turn ${m[1]}: Ardenna 7th Squad Phase. Command Points restored (${m[2]} CP).`
      : `Хід ${m[1]}: Фаза 7-го загону Арденни. Очки наказів відновлено (${m[2]} CP).`;
  }

  m = str.match(/^(.+?) перевязал раненого товарища \((.+?), \+(\d+) HP\) и прикрыл его позицию!$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} bandaged wounded comrade ${translateAtom(m[2], locale)} (+${m[3]} HP) and covered their position!`
      : `${translateAtom(m[1], locale)} перев’язав пораненого товариша (${translateAtom(m[2], locale)}, +${m[3]} HP) і прикрив його позицію!`;
  }

  m = str.match(/^(.+?) прикрыл товарища \((.+?)\) плотным строем \(\+22% к защите\)!$/);
  if (m) {
    return isEn
      ? `${translateAtom(m[1], locale)} shielded comrade ${translateAtom(m[2], locale)} in tight formation (+22% defense)!`
      : `${translateAtom(m[1], locale)} прикрив товариша (${translateAtom(m[2], locale)}) щільним строєм (+22% до захисту)!`;
  }

  // 6. Compound strings separated by " · " or " — "
  if (str.includes(' · ')) {
    const parts = str.split(' · ');
    const mapped = parts.map((p) => dict[p.trim()] ?? localizeDynamic(p.trim(), locale));
    if (mapped.some((p, i) => p !== parts[i].trim())) {
      return mapped.join(' · ');
    }
  }
  if (str.includes(' — ')) {
    const parts = str.split(' — ');
    const mapped = parts.map((p) => dict[p.trim()] ?? localizeDynamic(p.trim(), locale));
    if (mapped.some((p, i) => p !== parts[i].trim())) {
      return mapped.join(' — ');
    }
  }

  return str;
}

/**
 * Translates any canonical Russian game-data string (mission title, weapon name,
 * soldier bio, manga dialogue, battle log, callout, date, etc.) into the active locale.
 * Returns the original string untouched for `'ru'`.
 */
export function localizeText(text: string | undefined | null, locale: Locale): string {
  if (!text) return '';
  if (locale === 'ru') return text;
  const dict = locale === 'en' ? COMBINED_EN : COMBINED_UK;
  const exact = dict[text];
  if (exact !== undefined) return exact;
  const trimmed = text.trim();
  const exactTrim = dict[trimmed];
  if (exactTrim !== undefined) return exactTrim;
  return localizeDynamic(trimmed, locale);
}
