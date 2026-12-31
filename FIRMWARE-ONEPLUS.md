# Списки OnePlus и сравнение с HyperOS

Проверка 31.12.2026. Разобрана прошивка OnePlus 15 для EU, CPH2747_16.0.2.401(EX01), OxygenOS 16, Android 16, исправления безопасности 2025-12-01. Устройство не прошивалось, замеров на телефоне не было. Ниже описано содержимое файлов, а не измеренный эффект.

Глобальные прошивки OnePlus называются OxygenOS, китайские — ColorOS. Здесь разобрана OxygenOS. Китайская ColorOS для OnePlus 15 не проверялась, её списки могут отличаться.

## Источник

- Образы разделов взяты из [релиза oneplus_archive](https://github.com/spike0en/oneplus_archive/releases/tag/CPH2747_16.0.2.401%28EX01%29_EU). Это сторонний архив, в описании релиза он ссылается на полную OTA с сервера allawnofs.com. Саму OTA с официального сервера мы не скачивали, её подпись не проверялась.
- SHA-256 пяти частей архива совпали с указанными в релизе, 27 распакованных образов совпали с файлом хешей из того же релиза.
- Сборка подтверждена по build.prop: ro.build.display.id=CPH2747_16.0.2.401(EX01), ro.build.fingerprint=OnePlus/CPH2747EEA/OP611FL1:16/BP2A.250605.015/B.R4T3.1fd2bd3_18a9f1_18a3be:user/release-keys.
- Это самая новая сборка OnePlus 15 EU в архиве на день проверки. На форуме OnePlus уже упоминалась 16.0.10.500, её списки могут отличаться.
- Просмотрены 18 088 файлов из 13 разделов, включая содержимое APK, JAR, ZIP и gzip, текст UTF-8 и UTF-16, Base64. Поиск шёл по девяти известным ID. Зашифрованные данные так не находятся.

[tests/oneplus.py](tests/oneplus.py) повторяет извлечение и сравнение: `python -I -X utf8 tests/oneplus.py PATH_TO_EXTRACTED_ROOT`. Все списки, пути и SHA-256 файлов лежат в [oneplus-lists.json](oneplus-lists.json). В меню сайта попадает [docs/oneplus.js](docs/oneplus.js).

## Где встречается com.antutu.ABenchMark

| Файл | Что записано |
|---|---|
| odm/etc/temperature_profile/sys_thermal_control_config.xml | Отдельный температурный профиль вместе с com.antutu.benchmark.full и тремя пакетами Ludashi |
| system_ext/app/Battery/Battery.apk, вложенный battery_secret_plugin | Список бенчмарков для режима повышенной производительности |
| system/framework/oplus-services.jar, OplusBenchHelper | PKG_FOR_BENCHMODE, четыре пакета AnTuTu |
| system/framework/framework.jar, SQLiteGlobal | BenchAppList, режим синхронизации SQLite OFF |
| my_product/etc/refresh_rate_config.xml | rateId="3-1-2-3", в авторежиме 120 Гц по легенде файла |
| my_product/etc/oplus_vrr_config.json | blacklist, назначение в файле не описано |
| framework.jar, OplusDynamicFrameRateConfig | DISABLE_SCENE_PACKAGE, исключение из динамической частоты кадров |
| odm/firmware/tp/infiniti/vnd_edge_touch_config_main.xml | Отключение подавления касаний у края на экранах проверки тачскрина |

Есть и обратный пример. В COSA.apk список gameBlackList содержит com.antutu.benchmark.full и com.antutu.benchmark.full.lite, то есть игровой сервис не считает их играми.

### Температурный профиль

В таблице указана первая ступень tempGear, на которой в профиле появляется ограничение CPU или GPU. Число после cpu и gpu — номер уровня в таблицах thermal_cpulevel и thermal_gpulevel. Чем он больше, тем ниже предельные частоты (кроме отдельных промежуточных уровней).

| Профиль | CPU | GPU |
|---|---|---|
| globalPolicy, по умолчанию | ступень 3, уровень 3 | ступень 9, уровень 1 |
| AnTuTu и Ludashi, 5 пакетов | ступень 12, уровень 12 | ступень 12, уровень 6 |
| Geekbench, 3DMark, PCMark, GFXBench, 12 пакетов | ступень 13, уровень 12 | ступень 13, уровень 6 |
| PUBG Mobile, Honor of Kings, Mobile Legends, Wild Rift, CoD Mobile, Fortnite, 32 пакета | ступень 12, уровень 5 | не указано |
| Genshin Impact, Honkai Impact 3rd, Sky и другие, 16 пакетов | ступень 5, уровень 3 | не указано |

До этих ступеней у бенчмарков явно записано cpu="-1". Мы читаем это как отсутствие ограничения: уровня −1 в таблице нет, а в globalPolicy то же значение стоит на ступенях 0–2. Соответствие ступеней градусам в файле не указано. У Geekbench строки для ступеней 4–8 отсутствуют, правило их заполнения из файла не следует. Ещё у 21 обычного приложения, например com.android.settings и com.android.chrome, атрибута cpu в профиле нет вовсе. Это не то же самое, что снятое ограничение, поэтому в меню они не попали. Термозащита остаётся: на высоких ступенях ограничиваются все игры и бенчмарки из таблицы.

### Плагин battery_secret_plugin

Внутри Battery.apk лежит модуль с приложением com.oplus.battery.secret_dynamicfeature.SecretApplication. Он содержит два списка.

- Пять пакетов: два AnTuTu и три Ludashi. По коду Battery.apk этот путь используется, если устройство не помечено как realme (sRLMDevice) и служба Osense сообщает о поддержке режима.
- Пятнадцать пакетов, включая Geekbench, 3DMark, PCMark и AndroBench. Этот путь выбран для устройств realme при включённом режиме высокой производительности.

При включении плагин ставит sys.oplus.high.performance.spec=1 и вызывает enableBenchBoost. Оба списка могут заменяться облачной конфигурацией. Состояние Osense на реальном OnePlus 15 не проверялось.

### Режим SQLite

SQLiteGlobal.getDefaultSyncMode возвращает OFF для com.antutu.ABenchMark, com.antutu.benchmark.full, com.ludashi.benchmark и com.andromeda.androbench2. С [synchronous=OFF](https://www.sqlite.org/pragma.html#pragma_synchronous) база быстрее пишет, но может повредиться при отключении питания или сбое системы. Порт с таким именем получит этот режим для баз, открытых через Android SQLite без собственной настройки. Порты автора SQLite не используют, поэтому на сайте предупреждения нет.

## Группы в меню

Похожие списки обеих прошивок объединены. Настройки одной прошивки стоят в разделе «Прочее».

| Категория | HyperOS | OxygenOS |
|---|---|---|
| Игры | game, game2, pubg, yuanshen | thermal_control (ограничение CPU со ступени 12) |
| Бенчмарки и тесты | evaluation, arvr | профили бенчмарков из sys_thermal_control_config.xml |
| Прочее | power_app_cfg, SUPER CORE, Display, packageForNativeThread | Game Space (OplusGames.apk, default_open), Refresh Rate, ColorX (sys_graphic_enhancement_config.json, списки ofrc и edr3) |

Refresh Rate объединяет 160 пакетов refresh_rate_config.xml: 78 с rateId="7-…", 17 с rateId="4-…" и 65 с rateId="3-…" и disableViewOverride="true". Списки SmartFPS (list60, list60_game) из HyperOS убраны из меню. Их пакеты не добавлены в Refresh Rate: это другая настройка другой прошивки.

### Что исключено

Проверка 31.12.2026. Код 2 в refresh_rate_config.xml означает 60 Гц, если он стоит в rateId первым, это режим «авто». Таких ID на уровне пакета 532, они сохранены в oneplus-lists.json как refresh_rate_2.

- Game Space перенесён из «Игр» в «Прочее». Это список приложений, для которых игровой режим включён сразу, а не температурный профиль. 36 из 106 его ID закреплены на 60 Гц и убраны, осталось 70.
- По той же причине из thermal_control убран com.bairimeng.dmmdzz.nearme.gamecenter, а из ColorX — com.miHoYo.GenshinImpact и com.ngame.allstar.eu.
- 8 игр есть в температурных группах HyperOS, но OxygenOS держит их на 60 Гц: com.garena.game.kgid, com.garena.game.kgth, com.happyelements.AndroidAnimal.qq, com.miHoYo.GenshinImpact, com.miHoYo.hkrpg, com.miHoYo.Yuanshen, com.ngame.allstar.eu, com.tencent.af. В общих категориях они видны, только когда OxygenOS выключен. На HyperOS такого ограничения для них не найдено.
- Два пакета Speedtest убраны из бенчмарков. Это проверка сети, а OxygenOS ограничивает для них CPU со ступени 6 и частоту кадров до 60 со ступени 3.

В list60 и list60_game из HyperOS нет ни одного ID из общих категорий. Остальные диагностические приложения из evaluation оставлены: HyperOS относит их к той же температурной группе, что и AnTuTu. Код 1 (90 Гц), например у Fortnite, причиной для исключения не считался.

Пока включены оба переключателя, 53 общих ID отмечены ⭐ и стоят первыми.

Легенда refresh_rate_config.xml описывает только коды 0–3, код 3 означает 120 Гц. Коды 4 и 7 в ней не расшифрованы. Группы частоты экрана не говорят о тактовых частотах процессора. Остальные списки, в том числе gpp_app_list на 167 пакетов от Qualcomm, сохранены только в oneplus-lists.json.

## Сравнение с HyperOS

HyperOS — POCO X7 Pro, OS4.0.2.0.XOJMIXM, Android 17, MediaTek. OnePlus 15 — Android 16, Qualcomm. Сравниваются точные ID с учётом регистра. Различие моделей, дат и платформ тоже влияет на результат.

| Набор | HyperOS | OnePlus | Общих | Только HyperOS | Только OnePlus |
|---|---:|---:|---:|---:|---:|
| Бенчмарки, с обоими списками плагина | 64 | 22 | 15 | 49 | 7 |
| Игры с температурным профилем: game, game2, pubg, yuanshen против thermal_control | 56 | 32 | 10 | 46 | 22 |
| Все пакеты температурных профилей | 350 | 215 | 69 | 281 | 146 |
| Доступные в меню | 224 | 230 | 53 | 171 | 177 |
| Все извлечённые списки | 513 | 734 | 153 | 360 | 581 |

Общие бенчмарки: com.andromeda.androbench2, com.antutu.ABenchMark, com.antutu.ABenchMark.lite, com.antutu.benchmark.full, com.futuremark.dmandroid.application, com.glbenchmark.glbenchmark27, com.ludashi.aibench, com.ludashi.benchmark, com.ludashi.benchmark2, com.primatelabs.geekbench, com.primatelabs.geekbench5, com.primatelabs.geekbench5.corporate, com.primatelabs.geekbench6, com.primatelabs.geekbench6.corporate, org.benchmark.demo.

Только OnePlus: com.antutu.benchmark.full.lite, com.futuremark.pcmark.android.benchmark, com.ludashi.benchmark.play, com.primatelabs.geekbench7, net.kishonti.gfxbench, net.kishonti.gfxbench.gl.v50000.corporate, net.kishonti.gfxbench.v50006.corporate.

Общие игры с температурным профилем: com.epicgames.fortnite, com.pubg.krmobile, com.riotgames.league.wildrift, com.tencent.ig, com.tencent.igce, com.tencent.lolm, com.tencent.tmgp.cod, com.tencent.tmgp.pubgmhd, com.tencent.tmgp.sgame, com.tencent.tmgp.sgamece.

У HyperOS список бенчмарков длиннее и включает старые и диагностические приложения: CPU-Z, AIDA64, Speedtest, CPU Throttling Test. Speedtest у OnePlus тоже имеет профиль, но с ограничением CPU со ступени 6. Отсутствие ID в наших списках не доказывает, что система его не распознаёт.

## Названия

Для 98 новых ID названия взяты со страниц Google Play с точным ID, для 94 — из комментариев в refresh_rate_config.xml. Во втором случае рядом показан сам ID, потому что комментарии повторяются и местами неточны. У 13 новых ID названия нет. Даты добавлены для 94 ID.
