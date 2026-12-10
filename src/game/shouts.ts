import type { BattleShoutEvent, BattleUnit, ShoutEmotion } from './types';

interface ShoutLineSpec {
  text: string;
  emotion: ShoutEmotion;
}

const CHARACTER_SHOUTS: Record<
  string,
  { normal: ShoutLineSpec[]; intense: ShoutLineSpec[]; support?: ShoutLineSpec[] }
> = {
  viktor: {
    normal: [
      { text: 'Огонь на подавление!', emotion: 'determined' },
      { text: 'За седьмой отряд — пли!', emotion: 'fierce' },
      { text: 'Держим строй! Огонь!', emotion: 'determined' },
    ],
    intense: [
      { text: 'Прорыв! Не сбавлять темп!', emotion: 'triumph' },
      { text: 'Путь открыт — за мной!', emotion: 'fierce' },
    ],
  },
  alisa: {
    normal: [
      { text: 'Я тебя вижу! Получай!', emotion: 'determined' },
      { text: 'Не уйдёшь от меня!', emotion: 'fierce' },
      { text: 'В цель — без промаха!', emotion: 'focus' },
    ],
    intense: [
      { text: 'Вот так! За долину Брюль!', emotion: 'triumph' },
      { text: 'Прямо в яблочко!', emotion: 'triumph' },
    ],
  },
  roland: {
    normal: [
      { text: 'Пробью насквозь! Ха!', emotion: 'fierce' },
      { text: 'Броня? Не смеши меня!', emotion: 'fierce' },
      { text: 'Этеритовый заряд — пошёл!', emotion: 'determined' },
    ],
    intense: [
      { text: 'Радиатор в клочья! Гори!', emotion: 'triumph' },
      { text: 'Разнесу эту жестянку!', emotion: 'fierce' },
    ],
  },
  elena: {
    normal: [
      { text: 'Затаила дыхание… выстрел.', emotion: 'focus' },
      { text: 'Дистанция выверена.', emotion: 'focus' },
      { text: 'Тихо и точно.', emotion: 'focus' },
    ],
    intense: [
      { text: 'Цель снята. Следующий.', emotion: 'triumph' },
      { text: 'Безупречный выстрел.', emotion: 'focus' },
    ],
  },
  martha: {
    normal: [
      { text: 'Инженеры тоже бьют метко!', emotion: 'determined' },
      { text: 'Прикрываю фланг! Лови!', emotion: 'fierce' },
      { text: 'Получай свинца!', emotion: 'determined' },
    ],
    intense: [
      { text: 'Чистая работа!', emotion: 'triumph' },
      { text: 'Хех, недооценили механика!', emotion: 'triumph' },
    ],
    support: [
      { text: 'Сейчас подлатаю — как новенький!', emotion: 'triumph' },
      { text: 'Броня держит, не волнуйся!', emotion: 'determined' },
    ],
  },
  edelweiss: {
    normal: [
      { text: 'Бронебойным — ОГОНЬ!', emotion: 'fierce' },
      { text: 'Орудие наведено! Залп!', emotion: 'determined' },
      { text: 'Эдельвейс открывает огонь!', emotion: 'determined' },
    ],
    intense: [
      { text: 'Прямое попадание! Вот это залп!', emotion: 'triumph' },
      { text: 'Пробиваем линию обороны!', emotion: 'fierce' },
    ],
  },
};

const IMPERIAL_SHOUTS: { normal: ShoutLineSpec[]; boss: ShoutLineSpec[] } = {
  normal: [
    { text: 'Во имя Империи Кронос!', emotion: 'fierce' },
    { text: 'Смести мятежников!', emotion: 'fierce' },
    { text: 'Огонь по арденнцам!', emotion: 'alarm' },
  ],
  boss: [
    { text: 'Преклонитесь перед Железной Короной!', emotion: 'fierce' },
    { text: 'Жалкое сопротивление! Залп!', emotion: 'fierce' },
    { text: 'Стереть седьмой отряд в порошок!', emotion: 'alarm' },
  ],
};

export interface PickShoutOptions {
  isCritOrKill: boolean;
  isSupport?: boolean;
  isFirstShotOfBattle?: boolean;
  eventId: number;
  timestamp?: number;
}

/**
 * Pure deterministic selector for anime-style firing shouts and emotion clouds.
 * Triggers occasionally (~52% normal player shots, ~85% crits/kills/first shot, ~35% enemies).
 */
export function pickBattleShout(
  attacker: BattleUnit,
  options: PickShoutOptions,
  rng: () => number = Math.random,
): BattleShoutEvent | null {
  let chance: number;
  if (attacker.faction === 'ardenna') {
    if (options.isFirstShotOfBattle) {
      chance = 0.92;
    } else if (options.isCritOrKill) {
      chance = 0.85;
    } else if (options.isSupport) {
      chance = 0.72;
    } else {
      chance = 0.52;
    }
  } else {
    chance = attacker.isBoss ? 0.82 : options.isCritOrKill ? 0.55 : 0.34;
  }

  if (rng() > chance) {
    return null;
  }

  let pool: ShoutLineSpec[];
  if (attacker.faction === 'ardenna') {
    const key = attacker.characterId ?? (attacker.isTank ? 'edelweiss' : 'viktor');
    const charPool = CHARACTER_SHOUTS[key] ?? CHARACTER_SHOUTS.viktor;
    if (options.isSupport && charPool.support && charPool.support.length > 0) {
      pool = charPool.support;
    } else if (options.isCritOrKill && charPool.intense.length > 0) {
      pool = charPool.intense;
    } else {
      pool = charPool.normal;
    }
  } else {
    pool = attacker.isBoss ? IMPERIAL_SHOUTS.boss : IMPERIAL_SHOUTS.normal;
  }

  const chosen = pool[Math.floor(rng() * pool.length) % pool.length];
  return {
    id: options.eventId,
    unitId: attacker.id,
    characterId: attacker.characterId,
    speakerName: attacker.isTank
      ? attacker.isBoss
        ? 'Ген. фон Фалькен'
        : attacker.faction === 'ardenna'
          ? 'Экипаж «Эдельвейс-IV»'
          : 'Экипаж броневика'
      : attacker.name,
    faction: attacker.faction,
    portrait: attacker.portrait,
    text: chosen.text,
    emotion: chosen.emotion,
    x: attacker.x,
    y: attacker.y,
    timestamp: options.timestamp ?? Date.now(),
  };
}
