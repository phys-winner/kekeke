# Откуда взяты группы

Проверка 27.12.2026. В открытых каталогах последней стабильной Recovery-сборкой POCO X7 Pro Global (rodin, MIXM) была OS4.0.2.0.XOJMIXM, Android 17. Сверены [история Global](https://rom.123wen.cn/en/device/redmi-turbo-4-rodin/global/), [Tech Xiaomi](https://techxiaomi.com.br/en/firmware/51597) и [XiaomiROM](https://xiaomirom.com/en/download/redmi-turbo-4-poco-x7-pro-rodin-stable-OS4.0.2.0.XOJMIXM/). В каталогах встречаются разные даты публикации. Tech Xiaomi указывает 04.12.2026. Развёртывание по OTA может зависеть от региона и партии устройств.

Скачана полная [Recovery ROM с CDN Xiaomi](https://cdnorg.d.miui.com/OS4.0.2.0.XOJMIXM/rodin_global-ota_full-OS4.0.2.0.XOJMIXM-user-17.0-6c47a6158f.zip). При загрузке диапазонами также использовался [второй сервер Xiaomi](https://bn.d.miui.com/OS4.0.2.0.XOJMIXM/rodin_global-ota_full-OS4.0.2.0.XOJMIXM-user-17.0-6c47a6158f.zip).

- 7 313 842 802 байта. MD5 `6c47a6158f72558cc279595ebed7d079` совпал с опубликованным. Локальный SHA-256 `c97872a50f3cda5593e6b401b05940e41ca8b87059a703703d2ae149bf0f7981`.
- В META-INF/com/android/metadata указаны POCO/rodin_global/rodin, Android 17, SDK 37. В product/etc/build.prop поле ro.build.version.incremental равно OS4.0.2.0.XOJMIXM. Это сверка сборки и контрольных сумм. Подпись OTA отдельно не проверялась.
- Из payload.bin исследованы разделы odm, product, system, system_ext, vendor и mi_ext. Для чтения использовались [payload-dumper-go](https://github.com/ssut/payload-dumper-go/releases/tag/2.1.0), стандартная распаковка операций OTA с проверкой SHA-256 данных и [erofs-tools](https://github.com/sekaiacg/erofs-tools/releases/tag/v1.9.4-261112). Конфигурации PowerKeeper доступны как JSON в стандартном Base64. Закрытые форматы не разбирались. Файлы thermal-*.conf в odm/etc бинарные, температурные пороги из них не извлекались. Устройство не прошивалось.

## Каталог

[profiles.js](docs/profiles.js) содержит списки package names с исходным регистром. [tests/profiles.py](tests/profiles.py) повторяет извлечение из дерева распакованных разделов, включая оригинальный system_ext/app/PowerKeeper/PowerKeeper.apk. Запуск из корня проекта через `python tests/profiles.py PATH_TO_EXTRACTED_ROOT`. Исходные двоичные файлы не входят в проект.

| Запись в каталоге | Источник и смысл | Уникальных внутри группы |
|---|---|---:|
| game, game2, pubg, yuanshen | PowerKeeper.apk → assets/overlay/rodin_intl/local.config → thermal_group, игровые группы | 25, 19, 3, 10 |
| evaluation, arvr | Там же, оценка производительности и тесты | 63, 1 |
| class0, camera, navigation, video, demo, huanji | Там же, прочие группы | 144, 2, 19, 59, 1, 5 |
| power_app_cfg | vendor/etc/power_app_cfg.xml, элементы WHITELIST/Package. Параметры могут зависеть от Activity, FPS и режима окна | 92 |
| SUPER CORE | odm/etc/touch/gameturbotool-control.json, SUPER CORE.APP. Обработка касаний и первого кадра | 33 |
| list60_game, list60 | PowerKeeper.apk → assets/smartfps/rodin_intl/fps_local.config → fps_smart_group | 9, 107 |
| game_app_category_emotion, game_app_category_night | product/etc/displayconfig/game_app_category_list_backup.xml, резервные категории дисплея | 23, 9 |
| packageForNativeThread | product/etc/audio_thread_sched.xml, планирование аудиопотоков | 13 |

[350 уникальных имён thermal_group](tests/thermal-packages.txt), всего 513 уникальных имён в 19 группах. Повторения между группами сохранены. Исключено имя процесса с суффиксом :search, которое не является идентификатором приложения. «Популярные игры» — короткая подборка из этих списков. Названия остальных категорий сохраняют исходные ключи конфигураций.

Например, com.tencent.ig присутствует в yuanshen, com.mobile.legends в power_app_cfg, com.antutu.ABenchMark в evaluation и power_app_cfg. Группы не упорядочены по нагреву. Нет основания считать game или game2 гарантированно умеренными. Начинать разумнее с игр. AnTuTu — эксперимент с риском нагрева и расхода батареи. Ни одно значение системных настроек или термозащиты сайт не меняет. Совпадение имени не гарантирует выбор профиля. Возможны облачные обновления, проверка сертификата или иные условия. Для прошивок других моделей и регионов соответствие не подтверждено.

[Xiaomi](https://www.mi.com/global/support/faq/details/KA-528038/) упоминает поддержку высокой частоты кадров у ряда игр на X7 Pro. [Наблюдение с POCO F8 Ultra](https://github.com/Droid-Deck/DroidDeck/discussions/1496) касается конкретной конфигурации другого устройства. Идентификаторы сверялись также с Google Play для [Mobile Legends](https://play.google.com/store/apps/details?id=com.mobile.legends&gl=PH), [PUBG Mobile](https://play.google.com/store/apps/details?id=com.tencent.ig) и [Call of Duty](https://play.google.com/store/apps/details?id=com.activision.callofduty.shooter).

## Контрольные суммы SHA-256

Для JSON в PowerKeeper указаны хеши декодированного содержимого.

```text
011a26c92b4a9156579f0418762e74b10a55e1ca4b06ff43dc5e8adfc5c378c1  PowerKeeper.apk
dd3a8f3d3f9639f2d3733414955285ad62506d39e7e19d18e36abb295a8838bf  overlay/rodin_intl/local.config
55cc527f75530de9f8cae8a2640f1e7fa713ee4345232d2bfb4e85280d5458e4  smartfps/rodin_intl/fps_local.config
42b759fd627904db31ec0b453ba3fa61b352112c93a4e88ab593197da2fd2219  power_app_cfg.xml
d724f3936ea248603f1c0cb72fa44bf0d130c2e10a201820be4378f4ceb54965  gameturbotool-control.json
30ede73a384f64076e21f2564bd7f2abd7efd3e708d05fb7cd2e7956ebc8c106  game_app_category_list_backup.xml
b5a8ac170e34f066550ded1b3bf8e7902c59c554fa02f80293ac7b7a6716d40d  audio_thread_sched.xml
```

## Сортировка

В [dates.js](docs/dates.js) для каждого известного значения сохранена ссылка. Источники включают дату опубликованной карточки Google Play, [архив данных Google Play](https://github.com/gauthamp10/Google-Playstore-Dataset/tree/main/dataset) и запись выпуска в APKMirror. Дата в магазине может отличаться от начала фактической доступности игры по регионам. При расхождении для Asphalt 8 взята дата карточки Google Play. Для обновления можно вызвать `python tests/dates.py INPUT.json [MORE.json]`. Вход — объект с package name в качестве ключа и полями date и source, последние файлы приоритетнее. Импортируются только записи каталога с датой YYYY, YYYY-MM или YYYY-MM-DD и ссылкой HTTPS.

Сортировка внутри каждой категории идёт по возрастанию известных дат Android, при равенстве по отображаемому имени. Неизвестные даты идут в конце по имени. В интерфейсе даты не показываются. Возраст игры не говорит о совместимости порта.
## Повторная проверка конфигураций на POCO X7 Pro

27.12.2026 из той же Recovery ROM повторно загружены диапазоны, содержащие заголовок, метаданные OTA и разделы odm, vendor, system_ext и product. Для операций из payload.bin проверены SHA-256 сжатых данных. Разделы прочитаны как EROFS. Сборка product и хеши PowerKeeper.apk, power_app_cfg.xml, gameturbotool-control.json, game_app_category_list_backup.xml и audio_thread_sched.xml совпали с первым анализом. У powercontable.xml SHA-256 равен 71c22431d11cc5e4f63f48fe43ef77d3d249faba4791e57938955c216258e063.

### Что означает название профиля

В проверенных открытых штатных файлах нет единого профиля «Power up PUBG Super Core». Встречаются отдельные механизмы со своими списками. Для примера можно проследить одну игру в разных файлах.

| Проверка точного ID | com.tencent.ig, PUBG Mobile Global | com.tencent.tmgp.pubgmhd, 和平精英 |
|---|---|---|
| PowerKeeper assets/local.config → thermal_group | game2 | pubg |
| PowerKeeper assets/overlay/rodin_intl/local.config → thermal_group | yuanshen | pubg и yuanshen |
| vendor/etc/power_app_cfg.xml | строка 230, FPS Common, 60, 90 и 120 | строка 205, FPS Common, 60 и 90 |
| odm/etc/touch/gameturbotool-control.json → SUPER CORE.APP | нет | есть |
| product/etc/audio_thread_sched.xml → packageForNativeThread | нет | ImproveThreadToVIP |

В базе и региональном overlay различается членство. Приоритет групп и правила слияния в момент запуска из этих файлов не следуют. В международном overlay список pubg состоит ровно из com.tencent.tmgp.pubgm, com.tencent.tmgp.pubgmhdce и com.tencent.tmgp.pubgmhd. Корейский com.pubg.krmobile есть в game2. Нельзя автоматически распространить параметры одной региональной версии на все остальные.

Файл gameturbotool-control.json имеет config_name super_core_config, product rodin, version 2024040100. В объекте SUPER CORE у FIRSTFRAME_DURATION_ENABLE, SUPERTOUCH_ENABLE, FIRSTFRAME_BOOST_ENABLE и DYNAMIC_DROPBUFFER_ENABLE значение true. Все четыре поля логические. В APP есть 34 позиции и 33 уникальных имени. Нет численной длительности, величины ускорения или сопоставимого блока со значениями по умолчанию для отсутствующего пакета. Нельзя вывести из этих флагов назначение конкретного ядра либо гарантированное ускорение.

### Условия и численные параметры

В vendor/etc/power_app_cfg.xml условие задаётся вложенностью Package → Activity → FPS → WINDOW. Ниже для всех строк Activity.name и WINDOW.mode равны Common. Указанные FPS — значения селектора в кадрах в секунду. Они не являются результатами замера. Значения команд приведены из param1.

| Package | FPS.value | Команда | Значение и единицы |
|---|---|---|---|
| com.tencent.tmgp.pubgmhd | 60 / 90 | PERF_RES_FPS_FBT_BOOST_AFFINITY_BY_PID | 1 / 3, коды режима, не номера ядер |
| com.tencent.ig | 60 / 90 / 120 | PERF_RES_FPS_FBT_EXPECTED_FPS_MARGIN_BY_PID | −3 / −4 / −8, целочисленная поправка, масштаб в XML не указан |
| com.tencent.ig | 120 | PERF_RES_FRS_ENABLE | 1, флаг. В соседних ветках 60 и 90 его нет |
| com.mobile.legends | 90 / 120 | PERF_RES_FPS_FBT_BOOST_AFFINITY_BY_PID | 2 / 6, коды режима |
| com.mobile.legends | 90 / 120 | PERF_RES_FPS_FBT_EXPECTED_FPS_MARGIN_BY_PID | −8 / 0, необработанные значения |
| com.levelinfinite.sgameGlobal | Common | PERF_RES_FPS_GBE2_TIMER1_MS / TIMER2_MS | 200 / 800 мс |
| com.miHoYo.GenshinImpact и com.activision.callofduty.shooter | Common | PERF_RES_FPS_GBE2_TIMER1_MS / TIMER2_MS | 200 / 600 мс |
| com.netease.hyxd / com.tencent.tmgp.dwrg | 60 | PERF_RES_FPS_GBE2_TIMER1_MS | 170 / 70 мс соответственно |

Для двух таймеров единицы определяются суффиксом _MS. Привязка видна в строках 84, 591, 670, 1028 и 1372. Это настройки подсистемы, из них нельзя вычислить время отрисовки кадра. Отсутствие команды в ветке не означает нулевое значение. Параметры разных уровней могут складываться с другими политиками.

У Mobile Legends в ветке Common (power_app_cfg.xml, строка 152) три команды можно напрямую сопоставить с полями DefaultValue таблицы vendor/etc/powercontable.xml по точному имени.

| Команда | Строка таблицы | DefaultValue | param1 игры | Интерпретация |
|---|---:|---:|---:|---|
| PERF_RES_SCHED_CORE_CTL_POLICY_ENABLE | 3 | 1 | 0 | Целочисленный режим, диапазон таблицы 0–2 |
| PERF_RES_DRAM_CM_MGR_DRAM_OPP_CEIL | 456 | −1 | 3 | Код ограничения OPP, диапазон 0–127, специальное значение по умолчанию −1 |
| PERF_RES_FPS_FPSGO_EMA2_ENABLE | 1074 | 0 | 1 | Флаг, диапазон 0–1 |

DefaultValue — значение из справочника команд. Оно не подтверждает, что обычное приложение на телефоне работает именно с этим состоянием. Даже при совпадении имени на результат могут влиять другие запросы к службе, обновления, режим энергопотребления и температура.

<a id="audio"></a>
### Аудиопотоки

В product/etc/audio_thread_sched.xml в packageForNativeThread для com.tencent.tmgp.pubgmhd и ещё 12 пакетов указан qos_type ImproveThreadToVIP. В PlatformPerfLevels этому уровню соответствует SCHED_CPU_PRIORITY=2. Соседние ImproveThreadToNormal и ImproveThreadToRT имеют коды 0 и 1. В комментарии файла они обозначены cfs, rt и vip. Эти числа не задают относительную скорость. Отдельно у AF_OUTPUT_FLAG_DEEP_BUFFER базовый DefaultPerformanceConfig ссылается на SCHED_LEVEL_LOW с маской 0x0F, а HighPerformanceConfig на SCHED_LEVEL_HIGH с маской 0xFE. Связь между выбором этого режима и каждым именем пакета из списка VIP из XML не доказана. Оба примера относятся к аудио, а не ко всему игровому процессу.

Сайт не записывает эти параметры в систему. Числа описывают статические данные конкретной сборки. Из температурных конфигураций не выводились новые пороги и инструкции по изменению термозащиты.

<a id="catalog-ids"></a>
## Названия и доступные категории

Обновление 31.12.2026. Списки SmartFPS убраны из меню, игровые группы объединены в одну категорию, а evaluation и arvr дополнены бенчмарками OxygenOS. Из HyperOS в меню осталось 224 уникальных пакетов. Числа ниже относятся к версии только с HyperOS. Текущее устройство меню описано в [FIRMWARE-ONEPLUS.md](FIRMWARE-ONEPLUS.md).

В интерфейсе скрыты шесть групп раздела Other Applications. Исходные группы остались в profiles.js для аудита. Приложения, независимо указанные в списках производительности, сохранены в этих списках. Категория «Бенчмарки и тесты» объединяет evaluation и arvr с дедупликацией по точному ID. В данной сборке это 63 + 1 = 64 разных ID. Сохранены исходный регистр и привязка к источнику. Вместе с четырьмя игровыми и семью дополнительными группами доступны 335 уникальных пакетов. Ещё одна подборка популярных игр использует те же ID. В текущем выборе есть 119 записей с датой для скрытой сортировки.

[Названия](docs/names.js) загружаются статически. [Реестр источников](catalog-sources.json) содержит отдельную запись для каждого отображаемого названия, точный ID, ссылку и тип источника. Заголовки магазина могли быть сокращены, нормализованы или снабжены названием канала распространения. Часть названий приведена на оригинальном языке. Поле listed, если присутствует, сохраняет заголовок до сокращения. В приложении нет обращения к магазинам.

| Основание | Количество |
|---|---:|
| Страницы Google Play с точным ID | 139 |
| Xiaomi App Store | 43 |
| Tencent 应用宝 | 1 |
| [Google Playstore Dataset](https://github.com/gauthamp10/Google-Playstore-Dataset/tree/main/dataset), точное совпадение App Id | 17 |
| Другие публичные источники, в том числе AOSP, производители, архивы версий, каталоги, документация и описания приложений | 103 |
| Технические метки семейства из ID, без независимого подтверждения полного магазинного названия | 9 |
| Без достаточных данных, в списке остаётся точный ID | 23 |

Уровень уверенности различается. У 303 пакетов есть название с внешней ссылкой. Справочные, исторические и сторонние записи не являются подтверждением актуального официального названия. Ссылки на каталоги служат для сверки метаданных. Приложения из них не скачивались. Для девяти записей типа family использованы явные названия семейства, технический суффикс и контекст исходной группы. Например, в power_app_cfg.xml рядом с com.tencent.tmgp.bh3 присутствуют ветки .mi и .bilibili (строки 695, 706, 717). Для com.tencent.tmgp.pubgmhdce отображается техническая метка из группы pubg, без предположения о типе релиза. Для неизвестных идентификаторов названия не генерируются.
