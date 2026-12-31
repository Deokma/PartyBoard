
/** Original bilingual catalogue. Every card has its own identity and effect. */
export type CardKind="gear"|"boost"|"hex"|"aid";
export type GearSlot="weapon"|"armor"|"head"|"boots"|"charm"|"role";
export const gearSlots:readonly GearSlot[]=["weapon","armor","head","boots","charm","role"];
export type CardArt="pan"|"mop"|"helmet"|"receipts"|"elixir"|"cheese"|"tax"|"inspection"|"help"|"sandwich";
export type GearAbility="pairArmor"|"pairHead"|"pairBoots"|"novice"|"veteran"|"undeadHunter"|"dragonHunter"|"treasureSense"|"wardHand"|"wardGear"|"wardLevel";
export type CardEffect="draw"|"discard"|"weaken"|"comeback"|"guard"|"salvage"|"plunder"|"sap"|"tax"|"doubleAid";
export type MonsterAbility="unarmored"|"unhelmed"|"fury"|"rich"|"costly"|"shatter"|"relentless";
export type Card={id:string;kind:CardKind;name:string;en:string;power:number;slot?:GearSlot;icon:string;art?:CardArt;effect?:CardEffect;ability?:GearAbility;trait?:"scout"|"guardian"|"merchant"|"packer"};
export type Monster={name:string;en:string;power:number;icon:string;reward:number;ability?:MonsterAbility};
export type EncounterId="forge"|"chest"|"trader"|"sanctuary";
export type TrapEffect="level"|"hand"|"gear";
export type TrapAbility="loadedPocket"|"looseDebris"|"lowFloor"|"audit"|"corrode";
export type Door={kind:"monster";monster:Monster}|{kind:"loot";name?:string;en?:string;count?:number}|{kind:"trap";name?:string;en?:string;effect?:TrapEffect;count?:number;ability?:TrapAbility}|{kind:"encounter";id:EncounterId};
type Template=Omit<Card,"id">;
function rows(text:string){return text.trim().split("\n").map(row=>row.split("|"))}
function gear(slot:GearSlot,art:CardArt,icon:string,table:string):Template[]{return rows(table).map(([name,en,power],i)=>({kind:"gear",slot,name,en,power:+power,icon,art:slot==="weapon"&&i%2===0?"pan":slot==="armor"&&i%3===0?"helmet":art}))}
function action(kind:Exclude<CardKind,"gear">,art:CardArt,icon:string,table:string):Template[]{return rows(table).map(([name,en,power,extra],i)=>({kind,name,en,power:+power,icon,art:kind==="boost"&&i%3===1?"cheese":kind==="boost"&&i%3===2?"sandwich":kind==="hex"&&i%2?"inspection":kind==="aid"&&i%2?"sandwich":art,...(extra?{effect:extra as Card["effect"]}:{})}))}
const gearAbilities:Record<string,GearAbility>={
 "Key to every problem":"pairArmor","Minor repair hammer":"pairHead","Woodland lawyer’s axe":"undeadHunter","Thunderkeeper’s umbrella":"dragonHunter","Shop-sign rapier":"pairBoots","Moon chef’s saber":"novice","Drowsy slingshot":"novice","Shovel of forgotten quests":"undeadHunter","Ancient athlete’s kettlebell":"veteran","Money-back sword":"dragonHunter",
 "Mail turtle shell":"wardHand","Warm blanket mail":"wardLevel","Serving-tray shield":"pairHead","Draft-proof vest":"wardGear","Door hinge armor":"wardGear","Displeased king’s cloak":"veteran","Timetable shield":"pairBoots","Cloud felt jacket":"novice","Waterproof mantle":"wardLevel",
 "Brave courier cap":"pairBoots","Rune baker’s hood":"pairArmor","Crown of critical mistakes":"veteran","Quiet guard helm":"wardGear","Trouble-finder goggles":"treasureSense","Asteroid safety helmet":"wardLevel","Wreath of field victories":"veteran",
 "All-weather boots":"wardLevel","Silent retreat slippers":"novice","Detour boots":"pairArmor","Marsh guard skates":"pairHead","Sentry sandals":"wardHand","Skipping stone boots":"pairArmor","Purposeful galoshes":"wardGear","Dungeon marathon shoes":"veteran",
 "Lucky moon fragment":"treasureSense","Seal of canceled alarms":"wardHand","Watch with a spare minute":"novice","Bell pendant":"undeadHunter"
};
const changedEffects:Record<string,CardEffect>={
 "Dried lightning":"weaken","Champions’ toast":"comeback","Broth of grit":"guard","Double-rune coffee":"plunder","Giant’s milkshake":"comeback","Scroll of confidence":"guard","Courage pie":"salvage","Candy of stubbornness":"guard","Vial of recklessness":"weaken","Dragon mustard":"weaken","Knight’s dinner cracker":"salvage",
 "Renovation notice":"sap","Invoice for air":"tax","Counterfeit decree":"tax","Mosquito orchestra":"sap","Queue to the monster":"sap","Early report":"tax","Seal of disorder":"sap","Smiling fine":"tax","Critical typo":"sap","Permit for fury":"tax",
 "Thermos of fellowship":"doubleAid","Big spoon of solidarity":"guard","Comrade’s pretzel":"doubleAid","Two-handed rune":"weaken","Ally’s lantern":"plunder","Ladle of friendly soup":"guard","Volunteers’ signal":"doubleAid","Team-spirit syrup":"comeback","Map of a shortcut":"salvage","Celebration bun":"doubleAid"
};
export const handTemplates:readonly Template[]=([
 ...gear("weapon","mop","⚔",`
Сковорода возмездия|Frying pan of vengeance|2
Копьё из швабры|Mop spear|3
Ключ от всех неприятностей|Key to every problem|2
Молоток для мелкого ремонта|Minor repair hammer|3
Топор лесного юриста|Woodland lawyer’s axe|4
Зонтик громовержца|Thunderkeeper’s umbrella|3
Шпага из вывески|Shop-sign rapier|2
Сабля лунного повара|Moon chef’s saber|3
Сонная рогатка|Drowsy slingshot|1
Лопата забытых квестов|Shovel of forgotten quests|3
Гиря древнего атлета|Ancient athlete’s kettlebell|4
Меч с гарантией возврата|Money-back sword|4
`),
 ...gear("armor","receipts","⛨",`
Доспех из чеков|Receipt armor|3
Панцирь почтовой черепахи|Mail turtle shell|2
Кольчуга тёплого пледа|Warm blanket mail|2
Дорожный щит подноса|Serving-tray shield|2
Жилет против сквозняков|Draft-proof vest|1
Броня из дверных петель|Door hinge armor|3
Плащ недовольного короля|Displeased king’s cloak|3
Щит с расписанием|Timetable shield|2
Куртка из облачного войлока|Cloud felt jacket|2
Непромокаемая мантия|Waterproof mantle|3
`),
 ...gear("head","helmet","👑",`
Шлем из кастрюли|Cooking pot helmet|2
Шапка смелого курьера|Brave courier cap|1
Капюшон рунного пекаря|Rune baker’s hood|1
Корона критических ошибок|Crown of critical mistakes|2
Шлем тихого сторожа|Quiet guard helm|1
Очки поиска неприятностей|Trouble-finder goggles|2
Каска против астероидов|Asteroid safety helmet|2
Венок полевых побед|Wreath of field victories|1
`),
 ...gear("boots","receipts","🥾",`
Сапоги непогоды|All-weather boots|1
Тапочки бесшумного отступления|Silent retreat slippers|1
Ботинки запасного маршрута|Detour boots|1
Коньки болотной стражи|Marsh guard skates|2
Босоножки часового|Sentry sandals|1
Сапоги прыгающего камня|Skipping stone boots|2
Галоши с решительным характером|Purposeful galoshes|2
Кеды подземного марафона|Dungeon marathon shoes|2
`),
 ...gear("charm","elixir","🔮",`
Счастливый обломок луны|Lucky moon fragment|2
Печать отменённой тревоги|Seal of canceled alarms|1
Часы с лишней минутой|Watch with a spare minute|2
Подвеска колокольчика|Bell pendant|2
`),
 {kind:"gear",slot:"role",name:"Следопыт",en:"Trailfinder",power:1,icon:"⌖",art:"help",trait:"scout"},
 {kind:"gear",slot:"role",name:"Хранитель",en:"Warden",power:1,icon:"⛨",art:"helmet",trait:"guardian"},
 {kind:"gear",slot:"role",name:"Кладоискатель",en:"Treasure seeker",power:1,icon:"✦",art:"tax",trait:"merchant"},
 {kind:"gear",slot:"role",name:"Снабженец",en:"Quartermaster",power:1,icon:"✚",art:"sandwich",trait:"packer"},
 ...action("boost","elixir","✦",`
Подозрительный эликсир|Suspicious elixir|3
Героический сыр|Heroic cheese|5
Сушёная молния|Dried lightning|4
Мятный взрыв|Mint blast|2|draw
Тост чемпионов|Champions’ toast|3
Бульон стойкости|Broth of grit|2
Жетон второго дыхания|Second-wind token|1|draw
Кофе с двойной руной|Double-rune coffee|4
Молочный коктейль великана|Giant’s milkshake|5
Ореховая заначка|Nutty emergency stash|2|draw
Свиток уверенного тона|Scroll of confidence|3
Пирог с храбростью|Courage pie|4
Леденец упрямства|Candy of stubbornness|2
Пузырёк безрассудства|Vial of recklessness|5
Драконья горчица|Dragon mustard|4
Глоток рассвета|Sip of sunrise|2|draw
Сухарь рыцарского ужина|Knight’s dinner cracker|3
Талон на подкрепление|Reinforcement voucher|1|draw
`),
 ...action("hex","tax","☠",`
Налог на доблесть|Heroism tax|3
Внезапная проверка|Surprise inspection|5
Звонок от начальства|Call from management|2|discard
Объявление о ремонте|Renovation notice|2
Счёт за воздух|Invoice for air|4
Фальшивый указ|Counterfeit decree|3
Комариный оркестр|Mosquito orchestra|2
Очередь к чудовищу|Queue to the monster|4
Липкая записка|Sticky note|1|discard
Досрочный отчёт|Early report|3
Печать беспорядка|Seal of disorder|4
Претензия соседей|Neighbors’ complaint|2|discard
Штраф за улыбку|Smiling fine|3
Критическая опечатка|Critical typo|4
Разрешение на ярость|Permit for fury|5
Скандал в канцелярии|Office scandal|2|discard
`),
 ...action("aid","help","✚",`
Сомнительная помощь|Dubious assistance|4
Боевой бутерброд|Battle sandwich|2
Термос товарищества|Thermos of fellowship|3
Записка поддержки|Encouragement note|1|draw
Большая ложка участия|Big spoon of solidarity|3
Братский калач|Comrade’s pretzel|4
Руна двух рук|Two-handed rune|5
Быстрый перекус|Quick bite|2|draw
Фонарь союзника|Ally’s lantern|3
Ковш дружеского супа|Ladle of friendly soup|2
Подписка на везение|Luck subscription|1|draw
Сигнал добровольцев|Volunteers’ signal|4
Сироп командного духа|Team-spirit syrup|3
Общий запас сухарей|Shared cracker stash|2|draw
Карта обходного пути|Map of a shortcut|4
Праздничная плюшка|Celebration bun|3
`),
 ] as Template[]).map(c=>({...c,...(gearAbilities[c.en]?{ability:gearAbilities[c.en]}:{}),...(changedEffects[c.en]?{effect:changedEffects[c.en]}:{})}));
const monsterAbilities:Record<string,MonsterAbility>={
 "Cave debater":"unhelmed","Goblin on leave":"rich","Night-shift mouse":"unarmored","Skeleton without a pass":"unhelmed","Marsh toll collector":"costly","Sleeping giant":"unarmored","Stone janitor":"shatter","Underworld inspector":"costly","Goblin archivist":"unhelmed","Book-club ogre":"rich","Probation dragon":"relentless","Queue demon":"relentless","Reverse rat catcher":"unarmored","Translator skull":"unhelmed","Overnight delivery troll":"relentless","Dragon of missing letters":"rich","Contractor of darkness":"costly","Ogre with a spare hammer":"shatter","Royal goblin courier":"rich","Rat duke":"fury","Round-tower skeleton":"unhelmed","Lunch-break dragon":"rich","Double-shift demon":"relentless","Stone giant king":"shatter","Storm-pass dragon":"fury","Keeper of broken clocks":"costly","Endless meeting demon":"relentless","Winged courier dragon":"fury","Ogre watch captain":"unarmored","Gold-medal goblin":"rich","Lord of the empty archive":"costly","Ancient insomnia dragon":"fury"
};
export const monsters:readonly Monster[]=rows(`
Крыса-арендодатель|Landlord rat|2|rat|1
Скелет-бухгалтер|Skeleton accountant|4|skull|2
Гоблин с жалобой|Complaining goblin|5|goblin|2
Огр на диете|Ogre on a diet|7|ogre|2
Дракон-должник|Dragon in debt|10|dragon|3
Демон дедлайнов|Deadline demon|12|demon|3
Сырный контрабандист|Cheese smuggler|2|rat|1
Мышиный мэр|Mouse mayor|3|rat|1
Пещерный спорщик|Cave debater|3|goblin|1
Костяной садовник|Bone gardener|4|skull|2
Страж потерянных ключей|Keeper of lost keys|3|skull|2
Гоблин в отпуске|Goblin on leave|2|goblin|1
Мышь с дежурства|Night-shift mouse|4|rat|2
Скелет без пропуска|Skeleton without a pass|5|skull|2
Сборщик болотной пошлины|Marsh toll collector|6|goblin|2
Спящий великан|Sleeping giant|5|ogre|2
Каменный дворник|Stone janitor|6|ogre|2
Подземный инспектор|Underworld inspector|7|skull|2
Гоблин-архивариус|Goblin archivist|6|goblin|2
Огр из книжного клуба|Book-club ogre|8|ogre|2
Дракон на испытательном сроке|Probation dragon|8|dragon|2
Демон очередей|Queue demon|9|demon|3
Крысолов наоборот|Reverse rat catcher|6|rat|2
Череп-переводчик|Translator skull|7|skull|2
Тролль ночной доставки|Overnight delivery troll|9|ogre|3
Дракон потерянных писем|Dragon of missing letters|10|dragon|3
Подрядчик тьмы|Contractor of darkness|10|demon|3
Огр с запасным молотом|Ogre with a spare hammer|11|ogre|3
Гоблин-королевский курьер|Royal goblin courier|8|goblin|2
Крысокнязь|Rat duke|9|rat|3
Скелет из круглой башни|Round-tower skeleton|11|skull|3
Дракон с обеденным перерывом|Lunch-break dragon|12|dragon|3
Демон двойных смен|Double-shift demon|13|demon|3
Король каменных великанов|Stone giant king|14|ogre|4
Дракон грозового перевала|Storm-pass dragon|15|dragon|4
Хранитель разбитых часов|Keeper of broken clocks|13|skull|3
Демон бесконечных собраний|Endless meeting demon|16|demon|4
Летучий дракон-курьер|Winged courier dragon|14|dragon|4
Огр-капитан стражи|Ogre watch captain|12|ogre|3
Гоблин с золотым орденом|Gold-medal goblin|10|goblin|3
Повелитель пустого архива|Lord of the empty archive|17|demon|4
Древний дракон бессонницы|Ancient insomnia dragon|18|dragon|4
`).map(([name,en,power,icon,reward])=>({name,en,power:+power,icon,reward:+reward,...(monsterAbilities[en]?{ability:monsterAbilities[en]}:{})}));
const loot=rows(`
Тайник под лестницей|Cache under the stairs|2
Кошель за картиной|Purse behind a painting|1
Склад потерянных вещей|Lost-property depot|3
Бочка медных искр|Barrel of copper sparks|2
Сундук старого интенданта|Old quartermaster’s chest|3
Свиток на сдачу|Scroll for spare change|1
Два подарка с ярмарки|Two fairground gifts|2
Ночная посылка|Night parcel|2
Клад из треснувшей стены|Cracked-wall treasure|3
Сумка забытого путника|Forgotten traveler’s bag|2
Последний свёрток лавки|Shop’s last package|1
Бонус за визит|Visitor bonus|2
Трофейная полка|Trophy shelf|3
Солнечная шкатулка|Sunlit casket|2
`).map(([name,en,count])=>({kind:"loot" as const,name,en,count:+count}));
const trapAbilities:Record<string,TrapAbility>={"Ripped pocket":"loadedPocket","Stone hail":"looseDebris","Broken elevator":"lowFloor","Bag audit":"audit","Rust fog":"corrode"};
const traps=rows(`
Проклятие дурной славы|Curse of bad reputation|level|1
Скользкая ступень|Slippery step|level|1
Липкий рюкзак|Sticky backpack|hand|1
Вездесущая моль|Ubiquitous moth|gear|1
Разорванный карман|Ripped pocket|hand|2
Каменный град|Stone hail|gear|1
Сломанный лифт|Broken elevator|level|1
Пустая печать|Empty seal|hand|1
Дождь из винтиков|Rain of screws|gear|1
Неловкое падение|Awkward tumble|level|1
Ревизия сумки|Bag audit|hand|2
Ржавый туман|Rust fog|gear|1
`).map(([name,en,effect,count])=>({kind:"trap" as const,name,en,effect:effect as TrapEffect,count:+count,...(trapAbilities[en]?{ability:trapAbilities[en]}:{})}));
export const doorTemplates:readonly Door[]=[
 ...monsters.map(monster=>({kind:"monster" as const,monster})),...loot,...traps,
 ...(["forge","chest","trader","sanctuary"] as EncounterId[]).map(id=>({kind:"encounter" as const,id})),
];
export const deckCatalog={hand:handTemplates.length,doors:doorTemplates.length,monsters:monsters.length,total:handTemplates.length+doorTemplates.length} as const;

