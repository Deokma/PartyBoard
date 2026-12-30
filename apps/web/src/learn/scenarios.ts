import type {GameId} from '../catalog';

type Pair = [string,string];
type Step = {prompt: string; choices: Pair; answer: 0|1; hint: string; result: string};
const move=(prompt:string, choices:Pair, answer:0|1, hint:string, result:string):Step=>({prompt,choices,answer,hint,result});
export const scenarios = (ru:boolean):Record<GameId, [Step,Step,Step]> => ru ? {
  'tile-kingdom':[
    move('Пристройте плитку справа. Куда повернуть город?', ['Влево','Вверх'],0,'Стороны должны совпасть. Слева уже есть стена.','Город соединился. Теперь можно поставить фигурку на новую плитку.'),
    move('Куда поставить фигурку, чтобы получить очки сейчас?', ['На поле','В город'],1,'Поле оценивается только в конце партии. Попробуйте город.','Город свободен и замкнут. Фигурка получает очки и возвращается.'),
    move('Две городские плитки без гербов. Сколько очков?', ['4 очка','2 очка'],0,'За каждую плитку завершённого города дают 2 очка.','2 × 2 = 4 очка. В настоящей партии старайтесь замыкать свои объекты.'),
  ],
  'island-traders':[
    move('Где основать поселение у поля с зерном?', ['Рядом с домом','Через вершину'],1,'Между двумя поселениями нужна свободная вершина.','Поселение приносит 1 очко. К нему пристраиваем стартовую дорогу.'),
    move('Выпало 3 + 5. Шторма нет, зерна в банке хватает. Сколько получит синее поселение?', ['1 зерно','2 зерна'],0,'Две единицы получает город. Пока здесь поселение.','Каждое поселение рядом с полем 8 получает по одному зерну.'),
    move('Накопили 2 руды и 2 зерна. Сколько очков добавит улучшение поселения до города?', ['+2 очка','+1 очко'],1,'Одно очко за это поселение у вас уже есть.','Поселение стоило 1 очко, город стоит 2. Теперь он получает вдвое больше ресурсов.'),
  ],
  'loot-betrayal':[
    move('Вы на первом уровне. Что можно надеть до открытия двери?', ['Сковороду','Эликсир'],0,'Зелье пригодится в бою. До двери надевают оружие и броню.','Уровень 1 + оружие 2 = сила 3. Открываем дверь.'),
    move('Гоблин силой 5. Остальные спасовали. Как его победить?', ['Сразу в бой','Эликсир +3'],1,'Вы слабее. Нужна сила не меньше 6.','Теперь сила 6. Эликсир действует до конца этого боя.'),
    move('У вас 6 против 5. Как получить уровень?', ['Сражаться','Отступить'],0,'За отступление дают карту, но уровень не растёт.','Победа! Уровень 2 и две карты добычи. При равной силе выиграл бы монстр.'),
  ],
  'crown-conspiracy':[
    move('Выберите тайную роль, которая даст ещё две монеты.', ['Зодчий','Купец'],1,'Зодчий может построить два квартала. Для денег нужен Купец.','При раскрытии Купец получил 2 монеты. В кошельке теперь 4.'),
    move('Резиденция стоит 5 монет. Какой доход взять?', ['2 монеты','2 чертежа'],0,'Новый чертёж не оплатит постройку. Не хватает одной монеты.','4 + 2 = 6 монет. Теперь можно выбрать квартал для постройки.'),
    move('Какая постройка даст больше очков за этот ход?', ['Пекарский ряд','Лунная резиденция'],1,'Пекарский ряд дешевле, но даёт только одно очко.','Резиденция даёт 5 очков. Потратили 5 из 6 монет, осталась одна.'),
  ],
  'seven-horizons':[
    move('Первая эпоха. Что построить бесплатно для добычи камня?', ['Каменная печь','Роща мастеров'],0,'Роща даёт дерево. Для камня нужна печь.','Теперь есть камень. Когда все выберут, сработают эффекты и руки перейдут соседям.'),
    move('В новой руке Сад праздников. Как получить 3 очка культуры?', ['Продать за 3','Построить за 1'],1,'Продажа даёт монеты, но карта уходит в сброс.','Камень уже есть, платим 1 монету. Получаем 3 очка культуры, остаётся 3 монеты.'),
    move('Ваша цель — накопить 6 монет. Что сделать с Морским дозором?', ['Продать за 3','Построить за 1'],0,'Охрана поможет в конце эпохи, но строительство стоит монет.','3 + 3 = 6 монет. Сохраните их до конца и получите 2 очка казны.'),
  ],
} : {
  'tile-kingdom':[
    move('Add a tile on the right. Where should its city face?', ['Left','Up'],0,'Match the wall on the left.','The city is connected. You may now place a follower on the new tile.'),
    move('Where can your follower score immediately?', ['Field','City'],1,'Fields only score at the end.','The city is free and complete. Score it and take back your follower.'),
    move('Two city tiles, no shields. How many points?', ['4 points','2 points'],0,'A completed city gives 2 per tile.','2 × 2 = 4. Try to complete features you control.'),
  ],
  'island-traders':[
    move('Where can you settle beside the grain field?', ['Next to a house','Two corners away'],1,'Leave a corner free between settlements.','Gain 1 point, then connect a starting road.'),
    move('You roll 3 + 5. No storm and enough grain in the bank. What does the blue settlement earn?', ['1 grain','2 grain'],0,'Only towns gain two.','Each settlement next to the field marked 8 gains 1 grain.'),
    move('Upgrade for 2 ore and 2 grain. How does your score change?', ['+2 points','+1 point'],1,'Your settlement already scores 1.','Your town is worth 2 instead of 1 and earns twice the harvest.'),
  ],
  'loot-betrayal':[
    move('Level 1. What can you equip before opening the door?', ['Frying pan','Elixir'],0,'Save the potion for battle. Equip a weapon or armor.','Level 1 + weapon 2 = 3 power. Open the door.'),
    move('A goblin has 5 power. Everyone passed. How can you win?', ['Fight now','Elixir +3'],1,'You need at least 6.','Your power is now 6 for this battle.'),
    move('You lead 6 to 5. How do you level up?', ['Fight','Retreat'],0,'Retreat gives one card but no level.','Victory! Reach level 2 and draw two cards. The monster would win a tie.'),
  ],
  'crown-conspiracy':[
    move('Choose a secret role that awards two extra coins.', ['Mason','Broker'],1,'A Mason builds twice. Try the Broker.','Reveal the Broker to gain 2 coins. You now have 4.'),
    move('The residence costs 5. Which income should you take?', ['2 coins','2 blueprints'],0,'A new blueprint cannot cover the missing coin.','4 + 2 = 6 coins. You can now afford either building.'),
    move('Which district scores more on this turn?', ['Bakery row','Moon residence'],1,'The bakery is cheap but scores just 1.','Gain 5 points. Spend 5 of your 6 coins, leaving 1.'),
  ],
  'seven-horizons':[
    move('Era I. What can you build for free to supply stone?', ['Stone kiln','Craft grove'],0,'The grove supplies wood.','Stone is available. All picks take effect together, then hands pass.'),
    move('Your new hand has Festival gardens. How do you score 3 culture points?', ['Sell for 3','Build for 1'],1,'Selling pays coins but discards the card.','You have stone. Pay 1 for 3 culture points. You have 3 coins left.'),
    move('Your target is 6 coins. What do you do with Sea watch?', ['Sell for 3','Build for 1'],0,'Guards help at era end but they cost money.','3 + 3 = 6 coins. Keep them to score 2 treasury points at the end.'),
  ],
};
