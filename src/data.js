/* Миры (вступление и главы) */
const WORLDS = [
  {id: 'w0', label: 'Леонида', star: [.66, .6], starP: [.5, .7],
   copy: `<span class="eyebrow">Неофициальный фан-гид · Grand Theft Auto VI</span>
     <h1 class="display">Истории<br>Леониды.</h1>
     <p class="lead">Сюжет от тюремной камеры в Хэмлете до ограбления банка картеля в Вайс-Сити. Пролог и главы 1–3, биографии героев и места штата — и ни слова о том, что будет дальше.</p>
     <div class="acts"><a href="#story" class="btn btn-fill">Читать сюжет</a><a href="#characters" class="btn btn-glass">Персонажи <span class="chev">›</span></a></div>
     <div class="note">★ Спойлеры только до конца главы 3</div>`,
   cards: [
     {name: 'Вайс-Сити', motif: 'city', g: ['#ff9ac0', '#8a6cff'], x: 60, y: 17, r: 6, xm: 4, ym: 80, back: 'Неон, пляжи и деньги без чистого происхождения. Здесь разворачивается третья глава.'},
     {name: 'Леонида-Кис', motif: 'keys', g: ['#7fe0ee', '#1f88c0'], x: 76, y: 30, r: -5, xm: 56, ym: 83, back: 'Острова, закаты и контрабандисты старой школы. Здесь начинается история.'}]},
  {id: 'w1', label: 'Глава 1', star: [.66, .6], starP: [.5, .7],
   copy: `<span class="eyebrow">Глава 1 · Леонида-Кис</span>
     <h2 class="display">Just Like<br>Paradise</h2>
     <p class="lead">«Прямо как в раю». Люсия выходит из тюрьмы, Джейсон работает на старого контрабандиста — и одна «лёгкая работа» стоит им дома.</p>
     <div class="acts"><a href="#ch1" class="btn btn-glass">Читать главу <span class="chev">›</span></a></div>`,
   cards: [
     {name: 'Rusty Anchor', motif: 'keys', g: ['#ffc38a', '#e0679a'], x: 62, y: 18, r: -4, xm: 4, ym: 80, back: 'Бар на Кис, где празднуют освобождение Люсии и знакомятся с Маттиа.'},
     {name: 'Грассриверс', motif: 'swamp', g: ['#9be0b0', '#2f8f7a'], x: 77, y: 34, r: 5, xm: 56, ym: 83, back: 'Болота, аллигаторы и визит-центр с роковой ячейкой.'}]},
  {id: 'w2', label: 'Глава 2', star: [.66, .6], starP: [.5, .7],
   copy: `<span class="eyebrow">Глава 2 · Порт-Геллхорн</span>
     <h2 class="display">Paradise<br>Lost</h2>
     <p class="lead">«Потерянный рай». Мотель на забытом побережье, раненый Джейсон и сумка, из-за которой их чуть не убили.</p>
     <div class="acts"><a href="#ch2" class="btn btn-fill">Читать главу <span class="chev">›</span></a></div>`,
   cards: [
     {name: 'Мотель «Старлет»', motif: 'motel', g: ['#ffd9a0', '#ff7a6b'], x: 58, y: 16, r: 4, xm: 4, ym: 80, back: 'Временное убежище после побега из больницы. Номер 10 — у Вики.'},
     {name: 'Thrillbilly Mud Club', motif: 'hills', g: ['#f3d29a', '#a8703f'], x: 72, y: 30, r: -6, xm: 56, ym: 83, back: 'Грязь, эндуро и команда Билли в округе Келли.'}]},
  {id: 'w3', label: 'Глава 3', star: [.66, .6], starP: [.5, .7],
   copy: `<span class="eyebrow">Глава 3 · Вайс-Сити</span>
     <h2 class="display">Welcome to<br>Vice City</h2>
     <p class="lead">Неон, стрип-клуб Буби Айка, команда Рауля Баутисты и банк, где картель держит свои секреты.</p>
     <div class="acts"><a href="#ch3" class="btn btn-glass">Читать главу <span class="chev">›</span></a></div>`,
   cards: [
     {name: 'Jack of Hearts', motif: 'club', g: ['#5b2a8c', '#1a0f3d'], c: 'rgba(0,0,0,.55)', x: 60, y: 17, r: 5, xm: 4, ym: 80, back: 'Стрип-клуб Буби Айка в Кросстауне и штаб Only Raw Records.'},
     {name: 'Sinfrontera', motif: 'bank', g: ['#ffe2b0', '#d9a066'], x: 75, y: 31, r: -4, xm: 56, ym: 83, back: 'Национальный банк в Текесте, где картель хранит свои секреты.'}]}
];

/* Регионы карты: координаты в долях карты */
const REGIONS = [
  {id: 'vc', name: 'Вайс-Сити', en: 'Vice City', at: [.84, .5], c: ['#ff375f', '#ff9f0a'], ch: 'Главы 1 и 3',
   text: 'Солнечная столица Леониды: неон, пляжи Оушен-Бич, клубы, яхты и деньги без чистого происхождения. Кросстаун, Бейсайд, Литл-Куба, Текеста.',
   spots: ['Jack of Hearts — клуб Буби Айка', 'Sinfrontera National Bank', 'Больница Вайс-Сити']},
  {id: 'keys', name: 'Леонида-Кис', en: 'Leonida Keys', at: [.5, .9], c: ['#0aa5c2', '#64d2ff'], ch: 'Глава 1',
   text: 'Цепочка островов к югу от материка. Закаты, лодки и контрабандисты старой школы.',
   spots: ['Дом Джейсона на Ки-Ленто', 'Бар Rusty Anchor', 'Верфь Брайана Хедера']},
  {id: 'grass', name: 'Грассриверс', en: 'Grassrivers', at: [.62, .64], c: ['#30d158', '#0aa5c2'], ch: 'Глава 1',
   text: 'Бескрайние болота с аллигаторами и аэроглиссерами. Территория банды Kingfishers.',
   spots: ['Визит-центр Грассриверс', 'Лагерь Kingfishers']},
  {id: 'port', name: 'Порт-Геллхорн', en: 'Port Gellhorn', at: [.25, .46], c: ['#ff9f0a', '#ff6b5b'], ch: 'Глава 2',
   text: 'Забытое побережье Залива: выцветший курорт, дешёвые мотели, стрип-клуб Delights и грязевые гонки округа Келли.',
   spots: ['Мотель «Старлет»', 'Стрип-клуб Delights', 'Thrillbilly Mud Club']},
  {id: 'amb', name: 'Амброзия', en: 'Ambrosia', at: [.56, .24], c: ['#ffd60a', '#ff9f0a'], ch: 'Открытый мир',
   text: 'Сахарный край: заводские трубы, поля тростника, маленькие городки и байкерские клубы вдоль трасс.', spots: []},
  {id: 'kal', name: 'Маунт-Калага', en: 'Mount Kalaga National Park', at: [.3, .13], c: ['#34c759', '#5e5ce6'], ch: 'Открытый мир',
   text: 'Национальный парк на севере штата: горы, леса, охота, кемпинги и бездорожье подальше от неона.', spots: []}
];
