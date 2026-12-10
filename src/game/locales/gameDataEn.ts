// English dictionary for core game data: roster, weapons, base, lore, weather,
// trophies, customization, world map realms, and campaign + Sector 7 missions.

export const GAME_DATA_EN: Record<string, string> = {
  // ── WEAPONS ─────────────────────────────────────────────────────────────────
  'ПП «Брюль» М-32': 'Brul M-32 SMG',
  'Надёжный штурмовой пистолет-пулемёт ополчения с высокой плотностью огня на ближней дистанции.':
    'Dependable militia assault SMG delivering heavy close-quarters volume of fire.',
  'ПП «Эдельвейс» М-36': 'Edelweiss M-36 SMG',
  'Усовершенствованный ствол с этеритовым охлаждением — идеален для прорыва траншей.':
    'Upgraded barrel with aetherite cooling—built for aggressive trench assaults.',
  'Штурмовой карабин «Арден-IX»': 'Arden-IX Assault Carbine',
  'Экспериментальный арденнский карабин с бронебойными гильзами и компенсированной отдачей.':
    'Experimental Ardennan carbine firing armor-piercing rounds with compensated recoil.',
  'Винтовка «Вальд» обр. 1929': 'Wald M1929 Rifle',
  'Лёгкая самозарядная винтовка разведчиков, ценящаяся за точность при фланговых бросках.':
    'Lightweight semi-automatic scout rifle prized for crisp accuracy during flanking runs.',
  'Винтовка «Вальд-S» с диоптром': 'Wald-S Aperture Rifle',
  'Модернизированный газоотвод и точная нарезка для быстрого подавления огневых точек.':
    'Refined gas system and match rifling for rapid suppression of enemy strongpoints.',
  'Карабин «Искра Брюля»': 'Brul Spark Carbine',
  'Элитное оружие разведки с этеритовым ускорителем пули.':
    'Elite reconnaissance weapon fitted with an aetherite muzzle accelerator.',
  'Копьё «Ланкаар» М-1': 'Lancaar M-1 Lance',
  'Кумулятивное противотанковое копьё на твёрдом этеритовом заряде.':
    'Shaped-charge anti-tank lance powered by solid aetherite propellant.',
  'Копьё «Таймер» М-4': 'Theimer M-4 Lance',
  'Усиленная боевая часть, способная пробивать лобовую броню имперских машин.':
    'Reinforced warhead capable of punching straight through Imperial frontal armor.',
  'Копьё «Молот Валлена»': 'Vallen Hammer Lance',
  'Шедевр литейной Валлена: прожигает этеритовые щиты дредноутов с одного залпа.':
    'Masterwork of Vallen Foundry: burns through dreadnought aetherite plating in one salvo.',
  'Снайперская «Фальке» М-1': 'Falke M-1 Sniper Rifle',
  'Болтовая винтовка с четырёхкратной оптикой для снятия вражеских офицеров и расчётов.':
    'Bolt-action rifle with 4x optics built to neutralize enemy officers and weapon crews.',
  '«Брондель-Оптик» М-5': 'Brondel-Optik M-5',
  'Просветлённая оптика и тяжёлый ствол для безошибочной работы сквозь дым и сумерки.':
    'Coated optics and heavy match barrel for surgical shots through smoke and dusk.',
  '«Белая Валькирия» К-9': 'White Valkyria K-9',
  'Штучная снайперская винтовка, собранная для имперской гвардии и перенастроенная Еленой.':
    'Custom sniper rifle forged for the Imperial Guard and re-tuned by Elena.',
  'Карабин механика М-28': 'Mechanic Carbine M-28',
  'Компактный карабин полевого инженера — в паре с ремонтным ранцем держит отряд в строю.':
    'Compact field-engineer carbine paired with a repair pack to keep the squad fighting.',
  'Карабин «Шток» М-35': 'Stock M-35 Carbine',
  'Оснащён усиленным затвором и этеритовым сварочным блоком ускоренного ремонта.':
    'Reinforced bolt assembly paired with an aetherite rapid-weld repair unit.',
  '75-мм пушка «Эдельвейс»': '75mm Edelweiss Cannon',
  'Классическое танковое орудие с бронебойными и осколочно-фугасными зарядами.':
    'Classic tank gun firing armor-piercing and high-explosive shells.',
  '88-мм нарезная «Гроза Арденны»': '88mm Ardenna Storm Rifled Gun',
  'Длинноствольное орудие повышенной начальной скорости снаряда.':
    'Long-barreled high-velocity cannon engineered for armored duels.',
  '90-мм этеритовая «Валькирия-IV»': '90mm Valkyria-IV Aether Cannon',
  'Вершина инженерной школы Арденны: этеритовый ускоритель пробивает броню дредноутов.':
    'Pinnacle of Ardennan ordnance: its aetherite accelerator pierces dreadnought armor.',

  // ── INITIAL ROSTER ──────────────────────────────────────────────────────────
  'Виктор Арден': 'Viktor Arden',
  'Капитан': 'Captain',
  'Авангард-1': 'Vanguard-1',
  'Штурмовик · Командир': 'Shocktrooper · Commander',
  'Долина Брюль, Княжество Арденна': 'Brul Valley, Principality of Ardenna',
  'Мы не выбирали эту войну, но именно нам решать, что останется от Арденны после дыма.':
    'We did not choose this war, yet it falls to us to decide what remains of Ardenna when the smoke clears.',
  'Сын прославленного генерала Первой Континентальной войны, Виктор сознательно отказался от придворной карьеры в столице, выбрав кафедру военной картографии и инженерного дела в университете Брюля.':
    'Son of a celebrated general of the First Continental War, Viktor turned down a court career in the capital to teach military cartography and engineering at Brul University.',
  'Когда Восточная Империя Кронос перешла границу ради этеритовых копей, регулярная армия оказалась парализована интригами Регентского совета. Виктор собрал ополченцев и добровольцев в 7-й сводный отряд, унаследовав опытный танк своего отца — «Эдельвейс-IV».':
    'When the Eastern Kronos Empire crossed the border for Ardenna’s aetherite mines, the regular army was paralyzed by Regency Council intrigue. Viktor rallied militia and volunteers into the 7th Combined Squad, inheriting his father’s prototype tank, the Edelweiss-IV.',
  'Командирская сдержанность Виктора скрывает глубокий конфликт: он знает о тайной торговле этеритом между арденнскими сенаторами и имперскими промышленниками и намерен вывести предателей на чистую воду, не дав стране сгореть между двумя империями.':
    'Viktor’s calm command conceals a deeper struggle: he knows of the secret aetherite trade between Ardennan senators and Imperial industrialists, and vows to expose the traitors without letting his homeland burn between two superpowers.',
  'Алиса Моро': 'Alisa Moreau',
  'Заместитель и близкий соратник со времён обороны Брюля':
    'Executive officer and trusted comrade since the defense of Brul',
  'Елена фон Штейн': 'Elena von Stein',
  'Настороженное уважение, перерастающее в стратегический союз':
    'Guarded respect evolving into a strategic alliance',
  'Осколочная граната': 'Frag Grenade',
  'Верность Арденне': 'Loyalty to Ardenna',
  'Когда рядом есть союзник (< 180м)': 'When an ally is nearby (< 180m)',
  '+18% к урону и +10% к защите': '+18% damage and +10% defense',
  'Тактический расчёт': 'Tactical Calculus',
  'При атаке из укрытия': 'When attacking from cover',
  '+12% точности и +15 AP': '+12% accuracy and +15 AP',
  'Наследие Генерала': 'General’s Legacy',
  'При захвате флага или штурме': 'During camp capture or assault',
  '+28% к урону против пехоты': '+28% damage vs. infantry',

  'Сержант': 'Sergeant',
  'Ветер-2': 'Wind-2',
  'Разведчик': 'Scout',
  'Слобода Сен-Клер, Арденна': 'Saint-Clair Township, Ardenna',
  'Пока пекарня моего отца цела, я буду возвращаться с каждой разведки живой.':
    'So long as my father’s bakery still stands, I’m coming back alive from every single recon.',
  'До мобилизации Алиса управляла семейной пекарней на окраине пограничного городка Сен-Клер и состояла в городском дозоре. С детства она изучила каждую горную тропу, осушительный канал и старую каменоломню вдоль реки Брюль.':
    'Before mobilization, Alisa ran her family bakery on the outskirts of Saint-Clair and served in the town watch. Since childhood she has known every mountain trail, canal, and quarry along the Brul River.',
  'В первый день имперского наступления Алиса в одиночку вывела колонну беженцев из-под артиллерийского обстрела, задерживая передовой разъезд огнём из трофейной винтовки. Именно тогда её алый шарф стал неофициальным символом надежды для гражданского ополчения.':
    'On day one of the Imperial advance, Alisa single-handedly led refugees out from under artillery fire, holding off an enemy vanguard with a captured rifle. Her crimson scarf became the militia’s unofficial emblem of hope.',
  'В жилах Алисы течёт забытая кровь древних Этернов — народа, способного резонировать с природным этеритом. Она скрывает этот факт, зная, что и Империя, и инквизиция Федерации охотятся за носителями «искры».':
    'Forgotten blood of the ancient Aetherns flows in Alisa’s veins—a lineage able to resonate with raw aetherite. She keeps it hidden, knowing both the Empire and Federation Inquisition hunt bearers of the Spark.',
  'Безусловное доверие на поле боя': 'Unwavering trust on the battlefield',
  'Роланд Краус': 'Roland Kraus',
  'Заботится о нём, как младшая сестра': 'Watches over him like a younger sister',
  'Фланговая граната': 'Flanking Grenade',
  'Тропы Брюля': 'Trails of Brul',
  'На открытой местности или в высокой траве': 'In open ground or tall grass',
  '+15 AP и +8% точности': '+15 AP and +8% accuracy',
  'Алый шарф': 'Crimson Scarf',
  'При фланговой атаке': 'During a flanking attack',
  '+25% к урону с фланга': '+25% flanking damage',
  'Пробуждение Искры': 'Awakening of the Spark',
  'Если здоровье ниже 65%': 'When HP falls below 65%',
  '+35% защиты и +25% урона': '+35% defense and +25% damage',

  'Капрал': 'Corporal',
  'Молот-3': 'Hammer-3',
  'Бронебойщик': 'Lancer',
  'Литейный квартал Валлена': 'Vallen Foundry Quarter',
  'Броня лишь металл. Я плавил такую же в печах Валлена — и знаю, где она треснет.':
    'Armor is just metal. I cast the same steel in Vallen’s furnaces—and I know right where it cracks.',
  'Старший мастер-литейщик на металлургических заводах Валлена, Роланд пятнадцать лет отливал башни для арденнских бронепоездов. Его младшая сестра погибла во время подавления забастовки, спровоцированной агентами Атлантической Федерации.':
    'Master smelter at the Vallen Ironworks, Roland spent fifteen years casting turrets for Ardennan armored trains. His younger sister died during a strike crackdown provoked by Atlantic Federation agents.',
  'С тех пор Роланд презирает политиков всех мастей и служит не короне, а простым рабочим и солдатам, которых бросают под гусеницы. Его тяжёлый стальной наплечник выкован им самим из куска корабельной брони.':
    'Ever since, Roland has despised politicians of every stripe, fighting not for crowns but for workers and soldiers thrown beneath the treads. He forged his heavy steel pauldron himself from warship plate.',
  'В бою Роланд незаменим против вражеской техники: он способен выдержать близкий разрыв фугаса и хладнокровно всадить кумулятивное копьё точно в этеритовый радиатор имперского танка.':
    'In combat Roland is indispensable against enemy armor: able to shrug off a close HE blast and coolly drive a shaped-charge lance into an Imperial tank’s aetherite radiator.',
  'Марта Келлер': 'Martha Keller',
  'Старые коллеги по заводскому цеху №4': 'Old comrades from Foundry Shop #4',
  'Обещал прикрывать её на каждом прорыве': 'Swore to cover her on every breakthrough',
  'Бронебойный заряд': 'Armor-Piercing Charge',
  'Закалка литейщика': 'Foundry Temper',
  'Против бронетехники и пулемётов': 'Against armor and heavy weapons',
  '+22% бронепробития и +15% защиты': '+22% armor pierce and +15% defense',
  'Стойкость Валлена': 'Vallen Resolve',
  'При стрельбе без движения или из окопа': 'When firing stationary or from a trench',
  '+14% точности': '+14% accuracy',
  'Сокрушитель стали': 'Steel Breaker',
  'Попадание по радиатору техники': 'On hitting a vehicle’s radiator',
  '+35% критического урона по технике': '+35% critical damage vs. armor',

  'Лейтенант': 'Lieutenant',
  'Сокол-4': 'Falcon-4',
  'Снайпер': 'Sniper',
  'Замок Айзенберг (бывш. Империя Кронос)': 'Castle Eisenberg (formerly Kronos Empire)',
  'Выстрел за полверсты — единственная честная дипломатия, оставшаяся на этом континенте.':
    'A bullet from half a mile away is the only honest diplomacy left on this continent.',
  'Дочь опального имперского барона, казнённого за отказ передать этеритовые шахты ведомству маршала фон Фалькена. Елена прошла обучение в закрытой офицерской школе контрразведки Кроноса и в совершенстве владеет имперскими шифрами.':
    'Daughter of a disgraced Imperial baron executed for refusing to surrender his aetherite mines to Marshal von Falken. Elena trained at Kronos’s closed counterintelligence academy and mastered every Imperial cipher.',
  'Бежав в Арденну за полгода до войны, она передала княжескому штабу списки имперских агентов — но её досье было положено под сукно сенатором Вейном. Лишь капитан Арден поверил ей и принял под свою ответственность в 7-й отряд.':
    'Fleeing to Ardenna six months before the war, she handed the Principality a list of Imperial spies—only for Senator Wayne to bury her dossier. Captain Arden alone believed her and took her into the 7th Squad.',
  'Холодная, безупречно вежливая и смертоносная на дальней дистанции, Елена ведёт собственную партию: её цель — лично добраться до генерала Максимилиана фон Фалькена и узнать, кто именно подписал приказ о ликвидации её семьи.':
    'Cool, impeccably polite, and lethal at extreme range, Elena plays her own game: to confront General Maximilian von Falken and uncover who signed her family’s death warrant.',
  'Единственный офицер, доверивший ей винтовку без конвоя':
    'The only officer who trusted her with a rifle unescorted',
  'Максимилиан фон Фалькен': 'Maximilian von Falken',
  'Клятый враг и бывший сокурсник по академии': 'Sworn enemy and former academy classmate',
  'Бронебойный патрон': 'Armor-Piercing Round',
  'Ледяной прицел': 'Ice-Cold Sight',
  'На дистанции свыше 260м': 'At range beyond 260m',
  '+20% к урону и +8% к точности': '+20% damage and +8% accuracy',
  'Протокол разведки': 'Recon Protocol',
  'Атака по цели в укрытии': 'Attacking a target in cover',
  'Снижает эффективность вражеского укрытия, +15% урона': 'Reduces enemy cover bonus, +15% damage',
  'Приговор Айзенберга': 'Eisenberg Verdict',
  'Первый выстрел за ход': 'First shot of the turn',
  '+30% критического урона': '+30% critical damage',

  'Старшина': 'Master Sergeant',
  'Механик-5': 'Mechanic-5',
  'Инженер · Ремонт': 'Engineer · Repair',
  'Железнодорожный узел Верден': 'Verden Rail Junction',
  'Пока в руках гаечный ключ и банка этеритовой смазки, наш танк не сдастся.':
    'As long as I’ve got a wrench and a tin of aetherite grease, our tank isn’t quitting.',
  'Выпускница технического колледжа Вердена и лучшая ученица конструктора танков Теодора Ардена. Когда регулярная армия забраковала прототип «Эдельвейс-IV» как «слишком дорогой в обслуживании», именно Марта в тайне довела его трансмиссию и этеритовый двигатель до боевого совершенства.':
    'Graduate of Verden Technical College and star pupil of tank designer Theodor Arden. When the army rejected the Edelweiss-IV as "too costly to maintain," Martha secretly tuned its transmission and aetherite drive to perfection.',
  'В 7-м отряде Марта отвечает за жизнеспособность всей техники, пополнение боеприпасов на передовой и полевую медицину. Её рюкзак весит тридцать килограммов, но она бегает по окопам быстрее многих разведчиков.':
    'In the 7th Squad, Martha keeps every vehicle running, resupplies ammo at the front, and tends the wounded. Her pack weighs thirty kilos, yet she sprints through trenches faster than half the scouts.',
  'Марта убеждена, что передовые этеритовые технологии должны служить миру — локомотивам и электростанциям, а не пушкам, — и ведёт полевой журнал, мечтая перестроить разрушенные города после победы.':
    'Martha believes advanced aetherite technology belongs in locomotives and power plants rather than cannons—and keeps a field notebook to rebuild shattered towns after victory.',
  'Вместе перебирали двигатель «Эдельвейса» ночами': 'Rebuilt the Edelweiss engine together at night',
  'Хранит чертежи его отца': 'Guards his father’s blueprints',
  'Полевой ремонт / Лечение': 'Field Repair / First Aid',
  'Золотые руки': 'Golden Hands',
  'При ремонте танка или лечении союзника': 'When repairing a tank or healing an ally',
  '+30% объёма восстановления и +15 AP': '+30% recovery amount and +15 AP',
  'Инженерная смекалка': 'Engineering Ingenuity',
  'Вблизи танка «Эдельвейс-IV»': 'Near the Edelweiss-IV tank',
  '+20% защиты и +10% точности': '+20% defense and +10% accuracy',

  'Танк «Эдельвейс-IV»': 'Edelweiss-IV Tank',
  'Бронетехника': 'Armored Vehicle',
  'Стальной Щит': 'Iron Shield',
  'Средний танк · 2 CP': 'Medium Tank · 2 CP',
  'Секретное КБ Брюля': 'Secret Brul Design Bureau',
  'Опытный образец на очищенном этерите: мобильное укрытие, таран и главная ударная сила отряда.':
    'Refined-aetherite prototype: mobile cover, battering ram, and the squad’s primary striking fist.',
  'Спроектированный генералом Теодором Арденом как ответ на имперские тяжёлые танки серии «Кронос». Благодаря наклонным плитам катаной брони и компактному этеритовому приводу, «Эдельвейс-IV» превосходит имперские машины в манёвренности на горных серпантинах.':
    'Designed by General Theodor Arden to counter the Empire’s Kronos heavy tanks. With sloped rolled armor and a compact aetherite drive, the Edelweiss-IV outmaneuvers Imperial armor on mountain switchbacks.',
  'Слабое место машины — кормовой синий этеритовый радиатор. Командир обязан разворачивать танк лобовой бронёй к вражеским бронебойщикам и прикрывать корму пехотой.':
    'Its weak point is the glowing blue rear aetherite radiator. Commanders must keep its front glacis angled toward enemy lancers and screen the rear with infantry.',
  'За каждый выезд «Эдельвейс-IV» расходует 2 очка приказов (CP), но способен крушить вражеские мешки с песком, закрывать своим корпусом пехоту и вести огонь как бронебойными, так и осколочно-фугасными снарядами по площади.':
    'Each activation of the Edelweiss-IV costs 2 Command Points (CP), but it crushes sandbags, shields infantry with its hull, and fires both AP shells and area HE rounds.',
  'Главный механик-испытатель машины': 'Chief test mechanic of the vehicle',
  'Наследие отца и командный флагман': 'His father’s legacy and command flagship',
  'Фугасный залп (AoE)': 'HE Mortar Shell (AoE)',
  'Наклонная броня': 'Sloped Armor',
  'При попаданиях в лобовую проекцию': 'When struck from the front arc',
  'Снижает входящий урон пехотного оружия на 80%': 'Reduces incoming infantry weapon damage by 80%',
  'Форсаж этерита': 'Aetherite Overdrive',
  'В начале хода при полном здоровье > 70%': 'At turn start while HP > 70%',
  '+20 AP и +15% мощи орудия': '+20 AP and +15% cannon power',

  // ── BASE FACILITIES, POLICIES, ORDERS ───────────────────────────────────────
  'Арсенал и КБ Брюля': 'Brul Arsenal & Design Bureau',
  'Разработка вооружения и брони': 'Weapons & Armor R&D',
  'Конструкторское бюро 7-го отряда перерабатывает трофейные имперские чертежи и этеритовые сплавы в новые стволы, оптику и бронеплиты.':
    'The 7th Squad’s design bureau turns captured Imperial blueprints and aetherite alloys into new barrels, optics, and armor plates.',
  'Ур. 1: Базовое снаряжение ополчения и ремонт.': 'Lv. 1: Standard militia gear and field repairs.',
  'Ур. 2: Открывает оружие 2-го поколения (+30% огневой мощи) и усиленную пушку танка.':
    'Lv. 2: Unlocks Tier-2 weapons (+30% firepower) and an upgraded tank cannon.',
  'Ур. 3: Открывает экспериментальное этеритовое вооружение 3-го поколения и +12% урона отряда.':
    'Lv. 3: Unlocks experimental Tier-3 aetherite weapons and +12% squad damage.',
  'Учебный полигон': 'Training Ground',
  'Подготовка классов и Командирские приказы': 'Class Drills & Commander Orders',
  'Тактические стрельбища и полосы препятствий позволяют оттачивать слаженность бойцов и открывают новые Командирские приказы в бою.':
    'Tactical firing ranges and obstacle courses sharpen squad cohesion and unlock new Commander Orders in battle.',
  'Ур. 1: Доступны приказы «Сплотить строй» и «Огонь на поражение».':
    'Lv. 1: Unlocks “Hold the Line” and “All-Out Fire” orders.',
  'Ур. 2: Открывает приказ «Полевой ремонт» и снижает стоимость прокачки классов на 15%.':
    'Lv. 2: Unlocks “Emergency Repair” order and cuts class promotion costs by 15%.',
  'Ур. 3: Открывает приказ «Прорыв цепи» (+40 AP всем) и даёт +10% точности всем бойцам.':
    'Lv. 3: Unlocks “Breakthrough Surge” (+40 AP to all) and grants +10% accuracy to all units.',
  'Штаб разведки и лазарет': 'Intel HQ & Field Hospital',
  'Очки приказов, дешифровка и медицина': 'Command Points, Decryption & Medicine',
  'Перехват имперских радиограмм и полевой госпиталь ускоряют реакцию командования и возвращают раненых в строй.':
    'Intercepting Imperial radio traffic and staffing a field hospital speed up command tempo and return the wounded to duty.',
  'Ур. 1: Базовый запас командных очков (CP) на операцию.': 'Lv. 1: Standard Command Point (CP) pool per operation.',
  'Ур. 2: +1 дополнительное очко приказов (CP) каждый ход и +15% к здоровью пехоты.':
    'Lv. 2: +1 extra Command Point (CP) every turn and +15% infantry HP.',
  'Ур. 3: +2 очка приказов (CP) каждый ход и +25% к здоровью отряда.':
    'Lv. 3: +2 Command Points (CP) every turn and +25% squad HP.',
  'Этеритовый завод и снабжение': 'Aetherite Refinery & Logistics',
  'Логистика, ресурсы и полевые пайки': 'Logistics, Resources & Field Rations',
  'Очистка сырой этеритовой руды обеспечивает танк топливом, а казну отряда — стабильными поставками боеприпасов и финансов.':
    'Refining raw aetherite ore fuels the tank and sustains the squad treasury with steady munitions and funding.',
  'Ур. 1: Стандартное снабжение после операций.': 'Lv. 1: Standard post-operation supply payouts.',
  'Ур. 2: +25% Динаров и Этерита за операции, +1 граната/снаряд всему отряду.':
    'Lv. 2: +25% Dinars & Aetherite from missions, +1 grenade/shell for the entire squad.',
  'Ур. 3: +50% Динаров и Этерита за операции, +25 AP танку «Эдельвейс-IV».':
    'Lv. 3: +50% Dinars & Aetherite from missions, +25 AP for the Edelweiss-IV tank.',
  'Усиленные полевые пайки': 'Hearty Field Rations',
  '+20% макс. HP пехоты · +10 к боевому духу': '+20% max infantry HP · +10 Morale',
  'Горячее довольствие из пекарни Сен-Клер и регулярная ротация повышают выносливость бойцов на марше.':
    'Hot bread from Saint-Clair’s bakery and steady rotation boost squad endurance on the march.',
  'Форсированный выпуск снарядов': 'Accelerated Munitions Output',
  '+15% ко всему урону · +1 вторичный заряд': '+15% all damage · +1 secondary charge',
  'Цехи Валлена работают в три смены, снабжая 7-й отряд отборным этеритовым порохом и гранатами.':
    'Vallen’s workshops run triple shifts, supplying the 7th Squad with grade-A aetherite powder and grenades.',
  'Режим контрразведки': 'Counterintelligence Protocol',
  '+12% точности · +10% уклонения · +1 CP на старте': '+12% accuracy · +10% evasion · +1 starting CP',
  'Шифровальщики Елены глушат имперские перехваты и заранее раскрывают сектора обстрела противника.':
    'Elena’s cryptographers jam Imperial intercepts and map enemy firing arcs in advance.',
  'Сплотить строй': 'Hold the Line',
  'Повышает защиту всех союзников на +25% до конца хода.': 'Boosts all allies’ defense by +25% until turn end.',
  'Огонь на поражение': 'All-Out Fire',
  'Увеличивает огневую мощь всех союзников на +28% до конца хода.': 'Boosts all allies’ firepower by +28% until turn end.',
  'Экстренный ремонт': 'Emergency Repair',
  'Восстанавливает 40% прочности танка «Эдельвейс-IV» и 30% HP пехоте.':
    'Restores 40% armor to the Edelweiss-IV and 30% HP to infantry.',
  'Прорыв цепи': 'Breakthrough Surge',
  'Восстанавливает +40 AP всем бойцам для решительного штурма.':
    'Restores +40 AP to all squad members for a decisive assault.',

  // ── LORE, FACTION CRESTS, CUSTOMIZATION, WEATHER, TROPHIES ──────────────────
  'Восточная Империя Кронос': 'Eastern Kronos Empire',
  'Самодержавная сверхдержава · Столица: Айзенград': 'Autocratic Superpower · Capital: Eisengrad',
  'Крупнейшая индустриальная монархия континента Вальдория, объединённая железной рукой династии Кронос полвека назад. Её доменные печи, бронепоезда и паровые дредноуты пожирают миллионы тонн угля и очищенного этерита ежегодно.':
    'The largest industrial monarchy on Valdoria, forged under the Kronos dynasty half a century ago. Its furnaces, armored trains, and steam dreadnoughts devour millions of tons of coal and refined aetherite each year.',
  'С истощением собственных восточных месторождений Имперский Генштаб под руководством принца-маршала Максимилиана фон Фалькена разработал доктрину «Стального Полумесяца» — молниеносной аннексии нейтрального Княжества Арденна ради его нетронутых альпийских копей.':
    'As its eastern deposits ran dry, the Imperial Staff under Prince-Marshal Maximilian von Falken devised the "Iron Crescent" doctrine—a lightning annexation of neutral Ardenna for its alpine mines.',
  'Атлантическая Федерация': 'Atlantic Federation',
  'Коалиция западных республик · Союзник по расчёту': 'Coalition of Western Republics · Ally of Convenience',
  'Торгово-промышленный союз семи приморских республик, формально провозгласивший защиту свободы и конституционного строя. В действительности Федерация рассматривает Арденну лишь как буферную зону, способную обескровить армию Империи до начала большой войны.':
    'A commercial union of seven maritime republics formally committed to liberty and law. In truth, the Federation views Ardenna mostly as a buffer zone to bleed the Empire before the greater war.',
  'Дипломаты Федерации тайно блокируют поставки новейших орудий арденнскому ополчению, одновременно ведя сепаратные переговоры о разделе этеритовых концессий после войны.':
    'Federation diplomats quietly stall deliveries of modern artillery to Ardenna while negotiating postwar aetherite concessions behind closed doors.',
  'Княжество Арденна': 'Principality of Ardenna',
  'Нейтральная альпийская держава · Оплот 7-го отряда': 'Neutral Alpine Realm · Bastion of the 7th Squad',
  'Небольшое, но богатое горное княжество, чьи железнодорожные виадуки и литейные заводы соединяют Восток и Запад. Арденна веками сохраняла вооружённый нейтралитет благодаря всеобщей воинской повинности — Гражданскому Ополчению.':
    'A small yet rich mountain principality whose viaducts and foundries link East and West. For centuries Ardenna preserved armed neutrality through universal service in its Citizens’ Militia.',
  'После внезапной болезни князя власть оказалась в руках Регентского совета, раздираемого коррупцией. Сенатор Карл Вейн выступает за «почётную капитуляцию», тогда как 7-й сводный отряд капитана Ардена стал живым символом сопротивления.':
    'After the Prince’s sudden illness, power fell to a corrupt Regency Council. Senator Karl Wayne lobbies for "honorable capitulation," while Captain Arden’s 7th Squad has become the living symbol of resistance.',
  'Этерит и Индустриальная Революция': 'Aetherite & the Industrial Revolution',
  'Голубой минерал, изменивший облик войны': 'The Azure Mineral That Reshaped Warfare',
  'Этерит — кристаллический минерал лазурного свечения, залегающий в глубинных пластах Арденнских гор. При нагревании в реакторных камерах он высвобождает колоссальную кинетическую энергию, позволившую создать тяжёлые танки, бронепоезда и кумулятивные копья.':
    'Aetherite is an azure crystalline mineral buried beneath the Ardenna Range. Heated inside reactor chambers, it releases immense kinetic force—birthing heavy tanks, armored trains, and shaped-charge lances.',
  'Однако перегрев этеритовых контуров требует наружных радиаторов, светящихся характерным голубым светом. Поражение радиатора вызывает мгновенную детонацию топлива — главное правило, которое каждый бронебойщик учит в первый день.':
    'Yet overheating aetherite circuits require glowing blue external radiators. Striking a radiator causes instant fuel detonation—the first lesson every lancer learns.',
  'Тайный протокол Вердена': 'The Secret Verden Protocol',
  'Политический заговор внутри Регентского совета': 'Political Conspiracy Within the Regency Council',
  'Перехваченные Еленой фон Штейн шифрограммы указывают на существование секретного соглашения между имперским интендантством и группой арденнских промышленников во главе с сенатором Вейном.':
    'Ciphers intercepted by Elena von Stein reveal a clandestine pact between the Imperial Quartermaster Corps and Ardennan industrialists led by Senator Wayne.',
  'Согласно протоколу, железнодорожный узел Вердена должен был быть сдан Империи без единого выстрела в обмен на сохранение частных акций этеритовых рудников и неприкосновенность столичной аристократии.':
    'Under the protocol, Verden Rail Junction was to be surrendered without a shot in exchange for private mining shares and immunity for capital aristocrats.',
  'Наследие Искророждённых (Этернов)': 'Legacy of the Sparkborn (Aetherns)',
  'Древний миф и секретный проект Империи': 'Ancient Myth and Imperial Black Project',
  'По легендам, две тысячи лет назад племя Этернов укротило первородный этерит, создав сияющие копья и щиты, названные в хрониках «оружием Валькирий». Имперские учёные пытаются искусственно воспроизвести этот резонанс на борту дредноута «Железная Корона».':
    'Legend says two millennia ago the Aethern tribe tamed primeval aetherite, forging radiant "Valkyria arms." Imperial scientists try to replicate that resonance aboard the dreadnought Iron Crown.',
  'Полевые наблюдения показывают, что некоторые уроженцы долины Брюль — включая сержанта Алису Моро — непроизвольно усиливают реакцию этеритовых боеприпасов в критические моменты боя.':
    'Field observations show certain natives of Brul Valley—including Sergeant Alisa Moreau—unconsciously amplify aetherite munitions during moments of mortal peril.',
  'Арденна': 'Ardenna',
  '«Чиста как снег вершин, крепка как горная сталь»': '“Pure as summit snow, steadfast as mountain steel”',
  'Рандгриз-на-Арде': 'Randgriz-on-Arde',
  'Лазурный геральдический щит с серебряным цветком эдельвейса, золотой горной короной и перекрещёнными шпагами ополчения.':
    'Azure heraldic shield bearing a silver edelweiss blossom, golden alpine crown, and crossed militia sabers.',
  'Маневренная оборона, высокоточная стрельба и этеритовые средние танки.':
    'Mobile defense, precision marksmanship, and aetherite medium armor.',
  'Империя Кронос': 'Kronos Empire',
  '«Единая воля, железный порядок, вечная экспансия»': '“One will, iron order, eternal expansion”',
  'Шварцград': 'Schwarzgrad',
  'Багрово-обсидиановый щит с двуглавым железным орлом, стальной промышленной шестернёй и алой молнией гвардии.':
    'Crimson-and-obsidian escutcheon with a double-headed iron eagle, steel cogwheel, and scarlet guard lightning.',
  'Сокрушительные бронетанковые клинья, сверхтяжёлые дредноуты и штурмовые корпуса.':
    'Crushing armored spearheads, super-heavy dreadnoughts, and storm corps.',
  'Западная Торговая Федерация': 'Western Trade Federation',
  'Федерация': 'Federation',
  '«Золото и флот уравновешивают короны»': '“Gold and fleets balance the crowns”',
  'Порт-Вальдор': 'Port Valdor',
  'Изумрудный морской щит с золотыми весами правосудия, флотским якорем и тремя звёздами торговых палат.':
    'Emerald maritime shield emblazoned with golden scales of justice, naval anchor, and three chamber stars.',
  'Дипломатический баланс, морская блокада, тайные закупки этерита и финансирование союзников.':
    'Diplomatic leverage, naval blockades, covert aetherite trade, and proxy financing.',

  'Кобальт Арденны': 'Ardenna Cobalt',
  'Штатная окраска 7-го отряда': 'Standard 7th Squad Livery',
  'Классическая сине-стальная окраска опытного танка КБ Брюля с латунной окантовкой.':
    'Classic blue-steel coat of the Brul Design Bureau prototype with brass trim.',
  'Открыт с начала кампании': 'Unlocked from campaign start',
  'Лес Брюля': 'Brul Woodland',
  'Полевой камуфляж долины': 'Valley Field Camouflage',
  'Матовая оливково-мшистая схема для засад у мостов и лесных переправ долины Брюль.':
    'Matte olive-moss scheme suited for ambushes along Brul Valley bridges.',
  'Открывается после 1 пройденной главы': 'Unlocks after completing 1 chapter',
  'Закалка Валлена': 'Vallen Ember',
  'Литейный терракотово-графитовый окрас': 'Foundry Terracotta & Graphite Coat',
  'Термостойкая бронекраска литейных цехов Валлена: тёмный графит и огненная медь.':
    'Heat-resistant armor paint from Vallen’s ironworks: dark graphite and glowing copper.',
  'Открывается после 2 пройденных глав': 'Unlocks after completing 2 chapters',
  'Ночной Верден': 'Verden Midnight',
  'Ночной перехватчик разведки': 'Night Recon Interceptor',
  'Глубокий антрацитово-чернильный камуфляж ночных операций на железнодорожном узле Вердена.':
    'Deep anthracite-ink camouflage tailored for night raids at Verden Rail Junction.',
  'Открывается после 3 пройденных глав': 'Unlocks after completing 3 chapters',
  'Гвардия Эдельвейса': 'Edelweiss Guard',
  'Парадная броня освободителей': 'Liberators’ Parade Enamel',
  'Белоснежно-кремовая парадная эмаль с царственным золотом и ярко-лазурным этеритом.':
    'Ivory-white parade enamel trimmed in royal gold and luminous azure aetherite.',
  'Открывается после 4 пройденных глав': 'Unlocks after completing 4 chapters',
  'Белый Эдельвейс': 'White Edelweiss',
  'Герб 7-го сводного отряда': 'Crest of the 7th Combined Squad',
  'Горный цветок на синем щите — фамильный знак генерала Теодора Ардена.':
    'An alpine blossom on an azure shield—family crest of General Theodor Arden.',
  'Открыта с начала кампании': 'Unlocked from campaign start',
  'Лев Арденны': 'Lion of Ardenna',
  'Княжеский щит ополчения': 'Princely Militia Shield',
  'Золотой коронованный лев на алом поле — знак верности суверенитету Княжества.':
    'Crowned golden lion on scarlet—emblem of devotion to Ardenna’s sovereignty.',
  'Крылья Брюля': 'Wings of Brul',
  'Награда за оборону виадука': 'Viaduct Defense Commendation',
  'Серебряные крылья прорыва с цифрой «VII» — присваивается за победу у реки Брюль.':
    'Silver breakthrough wings bearing “VII”—awarded for victory at the Brul River.',
  'Открывается после Главы I': 'Unlocks after Chapter I',
  'Молот Валлена': 'Hammer of Vallen',
  'Эмблема литейного батальона': 'Foundry Battalion Insignia',
  'Перекрещённый молот и шестерня на фоне огненной наковальни.':
    'Crossed hammer and gear set over a blazing foundry anvil.',
  'Открывается после Главы II': 'Unlocks after Chapter II',
  'Копьё Валькирии': 'Valkyria Lance',
  'Древний знак Искророждённых': 'Ancient Mark of the Sparkborn',
  'Сияющее лазурное копьё, рассекающее имперскую корону.':
    'Radiant azure lance cleaving the Imperial crown in two.',
  'Открывается после Главы III': 'Unlocks after Chapter III',
  'Лоб корпуса': 'Front Glacis',
  'Штатная лобовая плита': 'Standard Front Plate',
  'Базовая катаная броня опытного образца «Эдельвейс-IV».': 'Baseline rolled armor plate of the Edelweiss-IV.',
  'Стандартные характеристики': 'Standard performance',
  'Штурмовой бульдозерный отвал': 'Assault Dozer Blade',
  'Тяжёлый зубчатый стальной отвал на гидроприводах — сносит заграждения и гасит лобовые попадания.':
    'Heavy hydraulic serrated steel blade—clears barricades and absorbs frontal hits.',
  '+95 HP · +12 брони · +20 урона по пехоте': '+95 HP · +12 Armor · +20 vs. Infantry',
  'Накладная броня «Эгида»': 'Aegis Appliqué Armor',
  'Блоки разнесённой динамической этеритовой брони, рассеивающие кумулятивные струи.':
    'Spaced reactive aetherite blocks engineered to disperse shaped-charge jets.',
  '+150 HP · +20 брони': '+150 HP · +20 Armor',
  'Борта и ходовая': 'Side Skirts & Drive',
  'Штатные надгусеничные полки': 'Standard Track Fenders',
  'Лёгкие заводские щитки без дополнительной нагрузки на трансмиссию.':
    'Lightweight factory fenders with no extra load on the transmission.',
  'Стандартная подвижность': 'Standard mobility',
  'Клёпаные бортовые экраны': 'Riveted Side Skirts',
  'Секционные противокумулятивные листы, прикрывающие катки и борт корпуса.':
    'Segmented spaced plates shielding road wheels and hull flanks.',
  '+110 HP · +14 брони': '+110 HP · +14 Armor',
  'Бортовые этеритовые форсаж-баки': 'Side Aetherite Boost Tanks',
  'Двойные резервуары очищенного этерита ускоряют ход танка и добавляют фугасный залп.':
    'Twin refined-aetherite tanks boost tank AP and add an extra HE shell.',
  '+20 AP · +1 фугасный снаряд': '+20 AP · +1 HE Shell',
  'Башня и прицел': 'Turret & Optics',
  'Базовый оптический прицел': 'Standard Optical Sight',
  'Стандартная командирская башенка с перископом.': 'Standard commander cupola with periscope.',
  'Стандартное наведение': 'Standard targeting',
  'Стереодальномер и прожектор': 'Stereo Rangefinder & Searchlight',
  'Боковые призмы Бронделя и бронированный прожектор повышают дальность и меткость стрельбы.':
    'Brondel prisms and an armored searchlight extend firing range and accuracy.',
  '+8% точности · +65 к дальности огня': '+8% Accuracy · +65 Fire Range',
  'Усиленная маска и дульный тормоз': 'Reinforced Mantlet & Muzzle Brake',
  'Массивный щиток башни и усиленный дульный тормоз увеличивают бронебойную мощь орудия.':
    'Massive turret shield and muzzle brake boost anti-armor lethality.',
  '+45 бронепробития · +30 урона пехоте · +8 брони': '+45 vs. Armor · +30 vs. Infantry · +8 Armor',
  'Китель 7-го отряда': '7th Squad Tunic',
  'Штатная форма ополчения Арденны': 'Standard Ardenna Militia Uniform',
  'Классическая синяя шинель ополчения с кремовыми отворотами и латунными пуговицами.':
    'Classic cobalt militia greatcoat with cream lapels and brass buttons.',
  'Егерь долины Брюль': 'Brul Valley Ranger',
  'Полевая маскировка разведдозора': 'Field Recon Camouflage',
  'Хвойно-оливковый плащ-накидка с песочной перевязью — сшит после битвы у моста Брюль.':
    'Pine-olive field cloak with sand sash—tailored after the Battle of Brul Bridge.',
  'Штурмовик Валлена': 'Vallen Stormtrooper',
  'Огнеупорный мундир литейных рот': 'Flameproof Foundry Uniform',
  'Угольно-графитовый китель с медной отделкой и багровыми обшлагами заводских дружин.':
    'Charcoal-graphite tunic with copper trim and crimson foundry cuffs.',
  'Ночная разведка Вердена': 'Verden Night Recon',
  'Тёмный оперативный комплект': 'Dark Operations Kit',
  'Полуночно-синий плащ с серебристыми петлицами для бесшумных ночных рейдов.':
    'Midnight-blue cloak with silver collar tabs for silent nocturnal raids.',
  'Парадный мундир Арденны': 'Ardenna Parade Dress',
  'Гвардейская форма героев войны': 'War Heroes’ Guard Dress',
  'Белоснежный княжеский мундир с золотым шитьём и лазурным аксельбантом.':
    'Snow-white princely tunic with gold braiding and azure aiguillette.',

  'Ясный день': 'Clear Day',
  'День': 'Day',
  'Чистое небо над позициями. Полная видимость и предсказуемая баллистика.':
    'Clear skies over the sector. Full visibility and textbook ballistics.',
  'Стандартная видимость и полная точность огня': 'Standard visibility and full firing accuracy',
  'Тёмная ночь': 'Pitch Night',
  'Ночь': 'Night',
  'Лунный свет и тени скрывают манёвры. Дальность обзора снижена, но фланговые атаки смертоносны.':
    'Moonlight and shadows mask movement. Sight range drops, yet flanking strikes turn deadly.',
  'Дальность -15% · Точность -10% · Фланг +12% урона': 'Range -15% · Accuracy -10% · Flank +12% dmg',
  'Проливной дождь': 'Heavy Rain',
  'Дождь': 'Rain',
  'Стена дождя размывает грунт и заливает оптику прицелов.': 'Sheets of rain soak the mud and blur rifle optics.',
  'Точность -8% · Дальность -10% · Ход пехоты -8%': 'Accuracy -8% · Range -10% · Infantry AP -8%',
  'Горный снегопад': 'Alpine Snowfall',
  'Снег': 'Snow',
  'Глубокий снег замедляет продвижение пехоты, но приглушает силуэты в укрытиях.':
    'Deep snow slows infantry while softening silhouettes in cover.',
  'Ход пехоты -12% · Точность -6% · Укрытие +8% защиты': 'Infantry AP -12% · Accuracy -6% · Cover +8% DEF',
  'Густой туман': 'Dense Fog',
  'Туман': 'Fog',
  'Молочная пелена резко режет дистанцию стрельбы, вынуждая сближаться вплотную.':
    'A milky veil slashes firing range, forcing close-quarters fights.',
  'Дальность -18% · Точность -10% · Маскировка +6%': 'Range -18% · Accuracy -10% · Concealment +6%',
  'Сильный ветер': 'High Gale',
  'Ветер': 'Wind',
  'Шквалистые порывы сносят дальние пули и гранаты, но срывают дым с открытых позиций.':
    'Squalling gusts deflect long-range rounds and grenades while clearing smoke off exposed ground.',
  'Дальний огонь/снайперы -12% точн. · Открытые цели +10% крит': 'Long/Sniper -12% acc. · Exposed +10% crit',

  'Первая кровь': 'First Blood',
  'Ликвидируйте первого бойца Восточной Империи на поле боя.': 'Eliminate your first Eastern Empire combatant.',
  '«На виадуке Брюль закончились дипломатические ноты и заговорила сталь.»':
    '“At Brul Viaduct, diplomatic notes fell silent and steel began to speak.”',
  'Сердце машины': 'Heart of the Machine',
  'Нанесите критический удар в кормовой этеритовый радиатор бронетехники.':
    'Score a critical hit on an armored vehicle’s rear aetherite radiator.',
  '«Даже дредноут бессилен, если ударить в его сияющее нутро.»':
    '“Even a dreadnought crumbles once you strike its glowing heart.”',
  'Пороховой гений': 'Powder Maestro',
  'Взорвите топливную или этеритовую бочку на тактической карте.':
    'Detonate a fuel or aetherite barrel on the tactical map.',
  '«Лучший снаряд — тот, что уже сложен в тылу у врага.»':
    '“The finest shell is the one already stacked behind enemy lines.”',
  'Хозяин высоты': 'Master of High Ground',
  'Поразите цель с 2-го этажа сторожевой вышки или эстакады.':
    'Hit a target from the 2nd floor of a watchtower or gantry.',
  '«Сверху поле боя читается как открытая штабная карта.»':
    '“From above, the battlefield reads like an open staff map.”',
  'Стальная жатва': 'Steel Harvest',
  'Нанесите сокрушительное увечье пехоте противника тяжёлым или взрывным огнём.':
    'Inflict devastating trauma on enemy infantry with heavy or explosive fire.',
  '«Война индустриальной эпохи не щадит никого.»': '“Industrial warfare spares no one.”',
  'Полевой хирург': 'Field Surgeon',
  'Остановите кровотечение или вылечите раненого бойца аптечкой или инженером.':
    'Staunch bleeding or heal a wounded soldier with a medkit or engineer.',
  '«Каждый спасённый боец — спасённая судьба Арденны.»': '“Every soldier saved is another piece of Ardenna’s future.”',
  'Тайный архив': 'Secret Archive',
  'Найдите первый спрятанный секрет на тактической карте.': 'Discover your first hidden secret on a battlefield.',
  '«В развалинах и высокой траве скрыто больше правды, чем в газетах.»':
    '“More truth hides in ruins and tall grass than in any newspaper.”',
  'Хранитель тайн Вальдории': 'Keeper of Valdoria’s Secrets',
  'Обнаружьте не менее 3 скрытых секретов за время кампании.': 'Uncover at least 3 hidden secrets across the campaign.',
  '«Ни один шифр Империи и Сената не ускользнул от 7-го отряда.»':
    '“Not a single Imperial or Senate cipher escaped the 7th Squad.”',
  'Сверх приказа': 'Above and Beyond',
  'Выполните дополнительное задание во время боевой операции.': 'Complete an optional side objective during combat.',
  '«Дисциплина выигрывает стычку, инициатива выигрывает войну.»':
    '“Discipline wins a skirmish; initiative wins the war.”',
  'Знамя Арденны': 'Banner of Ardenna',
  'Захватите вражескую базу и удерживайте её 2 хода подряд до победы.':
    'Capture an enemy camp and hold it for 2 consecutive turns to win.',
  '«Лазурный стяг с эдельвейсом реет над поверженным аванпостом.»':
    '“The azure edelweiss banner flies over the fallen outpost.”',
  'Сквозь бурю и туман': 'Through Storm & Fog',
  'Одержите победу в условиях непогоды (дождь, снег, туман, ветер или ночь).':
    'Win a battle under adverse weather (rain, snow, fog, gale, or night).',
  '«Погода ломает расписания штабов, но не волю 7-го отряда.»':
    '“Weather wrecks staff timetables—never the resolve of the 7th Squad.”',
  'Главный конструктор': 'Chief Designer',
  'Установите улучшенную 3D-запчасть на танк «Эдельвейс-IV» в мастерской.':
    'Install an upgraded 3D part on the Edelweiss-IV in the workshop.',
  '«Сталь, доработанная руками инженеров отряда, крепче заводской.»':
    '“Steel improved by squad engineers holds firmer than factory plate.”',
  'Гений тактики': 'Tactical Genius',
  'Завершите любую боевую операцию кампании с высшим рангом S.':
    'Complete any campaign operation with the highest S Rank.',
  '«Эту операцию внесут в учебники военной академии Рандгриза.»':
    '“This operation will be taught at Randgriz Military Academy.”',
  'Хроникёр войны': 'War Chronicler',
  'Запишите прогресс операции в слот сохранения или быстрый слот.':
    'Record progress in a save slot or quicksave slot.',
  '«Память о каждом манёвре бережно вписана на страницы хроники.»':
    '“Every maneuver is faithfully inked onto the pages of the chronicle.”',

  'Брюль-Град': 'Brul-Grad',
  '«Свет вершин не меркнет в буре»': '“The light of the peaks never fades in the storm”',
  'Альпийская держава, хранительница чистых этеритовых жил. 7-й отряд ведёт контрнаступление через 12 оперативных секторов по суше, морю и небу.':
    'An alpine realm guarding pure aetherite veins. The 7th Squad drives a counteroffensive across 12 sectors by land, sea, and sky.',
  'Айзенград': 'Eisengrad',
  '«Железо, Кровь и Единая Корона»': '“Iron, Blood, and One Crown”',
  'Милитаристская промышленная империя Востока. Её бронепоезда, дредноуты и орден Валькирий наступают тремя ударными клиньями.':
    'Militarist industrial empire of the East. Its armored trains, dreadnoughts, and Order of Valkyrias strike along three armored wedges.',
  'Порт-Атланта': 'Port Atlanta',
  '«Море, Торговля и Равновесие»': '“Sea, Commerce, and Balance”',
  'Морская торговая республика Запада. Снабжает Арденну через Порт-Солей и удерживает морские пути Западного моря.':
    'Western maritime trade republic supplying Ardenna via Port Soleil and policing the Western Sea.',
  'Северное Герцогство Вальдмарк': 'Northern Duchy of Waldmark',
  'Вальдбург': 'Waldburg',
  '«Хвойный щит Севера»': '“Evergreen Shield of the North”',
  'Северное герцогство, контролирующее хвойные тракты, ледяные перевалы и северные рубежи на пути к Остхавену.':
    'Northern duchy controlling pine highways, glacial passes, and the approaches to Osthaven.',
  'Вольные Южные Города': 'Southern Free Cities',
  'Соль-Мар': 'Sol-Mar',
  '«Золото весит больше стали»': '“Gold weighs more than steel”',
  'Союз южных купеческих полисов. Через их бухты и древние руины пролегают обходные пути к Железному Бастиону.':
    'League of southern merchant polises whose coves and ruins hide flanking routes to the Iron Bastion.',
};
