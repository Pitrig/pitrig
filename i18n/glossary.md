# Interface glossary

The terms and style of the `uk`, `ko`, `pl`, `de` and `es` catalogs (ADR 0031). One English term
keeps one translation everywhere, inflected as the grammar needs; an English word with two meanings
gets two terms, each used consistently. A new term goes into this table in the change that
introduces it.

| English | Українська | Polski | 한국어 | Deutsch | Español |
| --- | --- | --- | --- | --- | --- |
| board (the ESP32 device) | плата | płytka | 보드 | Board (das Board, die Boards) | placa |
| dashboard | дашборд | dashboard | 대시보드 | Dashboard (das) | dashboard (el dashboard, los dashboards) |
| widget | віджет | widżet | 위젯 | Widget (das) | widget (el) |
| screen / page / slot | екран / сторінка / слот | ekran / strona / slot | 화면 / 페이지 / 슬롯 | Bildschirm / Seite / Slot | pantalla / página / slot |
| display panel (the board's physical LCD) | панель дисплея | panel wyświetlacza | 디스플레이 패널 | Display-Panel (das) | panel LCD |
| display orientation / turn (the display 180°) | орієнтація дисплея / повернути | orientacja wyświetlacza / obrócić | 디스플레이 방향 / 회전 | Display-Ausrichtung / drehen | orientación del panel LCD / girar |
| layer / group | шар / група | warstwa / grupa | 레이어 / 그룹 | Ebene / Gruppe | capa / grupo |
| LED profile (which layer groups are shown) | профіль LED | profil LED | LED 프로필 | LED-Profil | perfil de LED |
| shared layer | спільний шар | warstwa wspólna | 공유 레이어 | gemeinsame Ebene | capa compartida |
| template | шаблон | szablon | 템플릿 | Vorlage | plantilla |
| font / font family | шрифт / сімейство шрифтів | czcionka / rodzina czcionek | 글꼴 / 글꼴 패밀리 | Schriftart / Schriftfamilie | fuente / familia de fuentes |
| face, weight (a font file) | накреслення | krój | 글꼴 파일 | Schnitt | variante |
| image (picture, the Image widget) | зображення | obraz | 이미지 | Bild | imagen |
| firmware image | образ прошивки | obraz firmware | 펌웨어 이미지 | Firmware-Image | imagen de firmware |
| working memory (RAM) | оперативна пам’ять | pamięć operacyjna | RAM | Arbeitsspeicher | memoria RAM |
| picture (LED picture) | малюнок | obrazek | 그림 | Motiv | dibujo |
| Shape widget / Lights widget | Фігура / Вогні | Kształt / Lampki | 도형 / 라이트 | Form / Leuchten | Forma / Luces |
| canvas / box | полотно / прямокутник | płótno / obszar | 캔버스 / 박스 | Arbeitsfläche / Rahmen | lienzo / recuadro |
| trace (a graph line) | крива | przebieg | 트레이스 | Kurve | curva |
| sweep (a graph drawn over its oldest samples) | розгортка | przemiatanie | 스윕 | Durchlauf | barrido |
| sweep (a value the LED simulator moves up and down on its own) | прогін | przemiatanie | 스윕 | Durchlauf | barrido |
| telemetry / field / value | телеметрія / поле / значення | telemetria / pole / wartość | 텔레메트리 / 필드 / 값 | Telemetrie / Feld / Wert | telemetría / campo / valor |
| source / binding | джерело / прив’язка | źródło / powiązanie | 소스 / 바인딩 | Quelle / Verknüpfung | origen / vínculo |
| caption | підпис | podpis | 캡션 | Beschriftung | rótulo |
| rule / condition / threshold | правило / умова / поріг | reguła / warunek / próg | 규칙 / 조건 / 임계값 | Regel / Bedingung / Schwellenwert | regla / condición / umbral |
| ramp / stop | колірна шкала / точка | skala kolorów / punkt | 색상 램프 / 지점 | Farbskala / Punkt | escala de colores / punto |
| gradient (a fill whose colour changes along its length) | градієнт | gradient | 그라데이션 | Verlauf | degradado |
| lamp (one LED) | лампа | lampka | 램프 | Leuchte | luz |
| LED strip (hardware) | світлодіодна стрічка | taśma LED | LED 스트립 | LED-Streifen | tira LED |
| strip (the on-screen row of lamps) | стрічка | rząd lampek | 스트립 | Leuchtenreihe | fila de luces |
| matrix / effect / gate | матриця / ефект / умова ввімкнення | matryca / efekt / warunek włączenia | 매트릭스 / 효과 / 활성 조건 | Matrix / Effekt / Einschaltbedingung | matriz / efecto / condición de activación |
| rev bar (lamps that show the revs) | ревбар | pasek obrotów | RPM 바 | Drehzahlleiste | barra de RPM |
| item / set (of the LED library) | предмет / набір | element / zestaw | 항목 / 세트 | Element / Set | elemento / conjunto |
| look (of a flag on lamps) | вигляд | wygląd | 스타일 | Stil | aspecto |
| built-in motion / gauge (types of a lamp layer) | готовий рух / шкала | wbudowany ruch / wskaźnik | 내장 움직임 / 게이지 | eingebaute Bewegung / Füllanzeige | movimiento integrado / indicador |
| run (of lamps) / step (of a rev bar) | відрізок / крок | odcinek / krok | 구간 / 단계 | Abschnitt / Stufe | tramo / paso |
| layer rule: watched (field) / switch-off margin / show time | правило шару: відстежує / запас вимкнення / час показу | reguła warstwy: obserwuje / margines wyłączenia / czas pokazywania | 레이어 규칙: 감시 / 꺼짐 여유 / 표시 시간 | Regel der Ebene: beobachtet / Ausschaltabstand / Anzeigedauer | regla de la capa: vigila / margen de apagado / tiempo de visualización |
| fade (of a layer) / colour order (of a strip) | плавний перехід / порядок кольорів | płynne przejście / kolejność kolorów | 페이드 / 색상 순서 | Ein- und Ausblenden / Farbreihenfolge | fundido / orden de colores |
| flash / blink / breathe (of lamps) | спалах / блимати / дихати | błysk / migać / pulsować | 번쩍임 / 깜박이다 / 숨 쉬듯 빛나다 | Blitz / blinken / atmen | destello / parpadear / respirar |
| pin / output | пін / вихід | pin / wyjście | 핀 / 출력 | Pin / Ausgang | pin / salida |
| shift light | індикатор перемикання передач | shift light | 시프트 라이트 | Shift-Light | shift light |
| firmware / flash | прошивка / прошити | firmware / wgrać firmware | 펌웨어 / 플래시하다 | Firmware / flashen | firmware / flashear |
| install mode / connector | режим встановлення / роз’єм | tryb instalacji / złącze | 설치 모드 / 커넥터 | Installationsmodus / Anschluss | modo de instalación / conector |
| update / restart | оновити / перезапустити | zaktualizować / uruchomić ponownie | 업데이트 / 다시 시작 | aktualisieren / neu starten | actualizar / reiniciar |
| safe mode | безпечний режим | tryb awaryjny | 안전 모드 | abgesicherter Modus | modo seguro |
| Save to board / Load from board | Зберегти на плату / Завантажити з плати | Zapisz na płytce / Wczytaj z płytki | 보드에 저장 / 보드에서 불러오기 | Auf Board speichern / Vom Board laden | Guardar en la placa / Cargar desde la placa |
| draft / configuration / document | чернетка / конфігурація / документ | wersja robocza / konfiguracja / dokument | 작업본 / 구성 / 문서 | Entwurf / Konfiguration / Dokument | borrador / configuración / documento |
| library / plugin / bridge | бібліотека / плагін / міст | biblioteka / wtyczka / most | 라이브러리 / 플러그인 / 브리지 | Bibliothek / Plugin / Brücke | biblioteca / plugin / puente |
| apply / live apply | застосувати / застосування наживо | zastosować / zastosowanie na żywo | 적용 / 실시간 적용 | anwenden / Live-Anwendung | aplicar / aplicación en vivo |
| link / port / device | з’єднання / порт / пристрій | połączenie / port / urządzenie | 연결 / 포트 / 장치 | Verbindung / Port / Gerät | conexión / puerto / dispositivo |
| connect | під’єднати | połączyć | 연결 | verbinden | conectar |
| upload / download | передати / завантажити | przesłać / pobrać | 업로드 / 다운로드 | übertragen / herunterladen | enviar / descargar |
| Remove / Delete | Вилучити / Видалити | Usuń | 제거 / 삭제 | Entfernen / Löschen | Quitar / Eliminar |
| tap / tap zone | дотик / зона дотику | dotknięcie / strefa dotyku | 탭 / 탭 영역 | Tippen / Tippbereich | toque / zona táctil |
| knob (a turning control on the wheel) | крутилка | pokrętło | 노브 | Drehregler | mando |
| board button (a key on the board itself) | кнопка на платі | przycisk na płytce | 보드의 버튼 | Taste am Board | botón de la placa |
| PC | комп’ютер | komputer | PC | PC | PC |
| invalid | недійсний | nieprawidłowy | 잘못된 | ungültig | no válido |
| report (a problem report) / Report a problem | звіт / Повідомити про проблему | zgłoszenie / Zgłoś problem | 보고 / 문제 보고 | Meldung / Problem melden | informe / Informar de un problema |
| picture of the window (in a report) | знімок вікна | zrzut okna | 창 캡처 | Fensterbild | captura de la ventana |
| lap / gear | коло / передача | okrążenie / bieg | 랩 / 기어 | Runde / Gang | vuelta / marcha |
| frame (of an animation) | кадр | klatka | 프레임 | Frame (der) | fotograma |
| fill / no fill (of a box) | заповнення / без заповнення | wypełnienie / bez wypełnienia | 채우기 있음 / 채우기 없음 | Füllung / ohne Füllung | relleno / sin relleno |
| border (of a box) | рамка | obramowanie | 테두리 | Kontur | borde |
| board default | типове для плати | domyślne dla płytki | 보드 기본값 | Board-Vorgabe | predeterminado de la placa |
| Updates (the header button) | Оновлення | Aktualizacje | 업데이트 | Updates | Actualizaciones |
| imported (a font, beside bundled) | імпортований | zaimportowana | 가져옴 | importiert | importada |
| font weight names (Thin … Black, Italic) | Тонкий … Наджирний, курсив | Cienki … Ciężki, kursywa | Thin … Black, Italic | Thin … Black, Italic | Fina … Ultranegrita, cursiva |
| tyre / wheel (of the car) | шина / колесо | opona / koło | 타이어 / 바퀴 | Reifen / Rad | neumático / rueda |
| tyre compound | суміш шин | mieszanka opon | 타이어 컴파운드 | Reifenmischung | compuesto de neumáticos |
| tyre carcass / tyre surface | каркас шини / поверхня шини | karkas opony / powierzchnia opony | 타이어 카커스 / 타이어 표면 | Reifenkarkasse / Reifenoberfläche | carcasa del neumático / superficie del neumático |
| tyre temperature inner / middle / outer | внутрішня / середня / зовнішня частина | strona wewnętrzna / środek / strona zewnętrzna | 안쪽 / 가운데 / 바깥쪽 | innen / Mitte / außen | interior / centro / exterior |
| temperature grade (a value from 0 to 3 against a window) | оцінка температури | ocena temperatury | 온도 등급 | Temperaturstufe | grado de temperatura |
| temperature window (of tyres, brakes) | робоче вікно | okno robocze | 작동 온도 범위 | Temperaturfenster | ventana de temperatura |
| wheel lock / wheel spin | блокування / пробуксовування | blokowanie / buksowanie | 잠김 / 헛돎 | Blockieren / Durchdrehen | bloqueo / patinaje |
| brake pad / brake disc | гальмівна колодка / гальмівний диск | klocek hamulcowy / tarcza hamulcowa | 브레이크 패드 / 브레이크 디스크 | Bremsbelag / Bremsscheibe | pastilla de freno / disco de freno |
| throttle / brake / clutch (pedal) | газ / гальмо / зчеплення | gaz / hamulec / sprzęgło | 스로틀 / 브레이크 / 클러치 | Gas / Bremse / Kupplung | acelerador / freno / embrague |
| lap valid / invalid | коло зараховане / незараховане | okrążenie zaliczone / niezaliczone | 유효 랩 / 무효 랩 | Runde gültig / ungültig | vuelta válida / no válida |
| sector / split | сектор / проміжний час | sektor / międzyczas | 섹터 / 구간 기록 | Sektor / Zwischenzeit | sector / parcial |
| delta (to a reference lap) | дельта | delta | 델타 | Delta | delta |
| gap / interval (between cars) | відрив / інтервал | odstęp / odstęp do auta przed | 간격 / 바로 앞 차와의 간격 | Abstand / Intervall | diferencia / intervalo |
| personal best / session best / all-time best | особистий рекорд / найкращий у сесії / рекорд за весь час | rekord osobisty / najlepszy w sesji / rekord wszech czasów | 개인 최고 / 세션 최고 / 역대 최고 | persönliche Bestzeit / Session-Bestzeit / Allzeit-Bestzeit | mejor marca personal / mejor de la sesión / mejor histórico |
| lap estimate | оцінка кола | szacowany czas okrążenia | 예상 랩 | Rundenprognose | vuelta estimada |
| standings / overall / class | турнірна таблиця / загальний залік / клас | klasyfikacja / klasyfikacja generalna / klasa | 순위 / 전체 순위 / 클래스 | Rangliste / Gesamtwertung / Klasse | clasificación / clasificación general / clase |
| relative table | таблиця найближчих авто | tabela relative | 상대 순위표 | Relativtabelle | tabla de relativos |
| class rival (ahead, behind) | суперник у класі (попереду, позаду) | rywal w klasie (z przodu, z tyłu) | 클래스 경쟁자(앞, 뒤) | Klassenrivale (vorn, hinten) | rival de clase (delante, detrás) |
| car (in a race) | авто | samochód | 차량 | Auto | auto |
| session (practice, qualifying, race, warm-up) | сесія (практика, кваліфікація, гонка, розминка) | sesja (trening, kwalifikacje, wyścig, rozgrzewka) | 세션(연습, 예선, 레이스, 웜업) | Session (Training, Qualifying, Rennen, Warm-up) | sesión (práctica, clasificación, carrera, calentamiento) |
| stint | стинт | stint | 스틴트 | Stint | tanda |
| pit lane / pit box / pit stop | піт-лейн / піт-бокс / піт-стоп | aleja serwisowa / stanowisko serwisowe / pit stop | 피트 레인 / 피트 박스 / 피트 스톱 | Boxengasse / Boxenplatz / Boxenstopp | calle de boxes / box / parada en boxes |
| traction control / driver aids | контроль тяги / допомога водієві | kontrola trakcji / asysty kierowcy | 트랙션 컨트롤 / 주행 보조 | Traktionskontrolle / Fahrhilfen | control de tracción / ayudas al piloto |
| puncture / penalty | прокол / штраф | przebita opona / kara | 펑크 / 페널티 | Reifenschaden / Strafe | pinchazo / penalización |
| pit limiter | піт-лімітер | limiter prędkości | 피트 리미터 | Boxenlimiter | limitador de velocidad |
| fuel (in the car) / fuel margin / reserve laps | пальне / додаткове пальне / додаткові кола | paliwo / zapas paliwa / okrążenia zapasu | 연료 / 연료 여유분 / 여유 랩 | Kraftstoff / Kraftstoffreserve / Reserverunden | combustible / combustible extra / vueltas extra |
| virtual energy | віртуальна енергія | energia wirtualna | 가상 에너지 | virtuelle Energie | energía virtual |
| checkered flag / safety car | картатий прапор / машина безпеки | flaga w szachownicę / samochód bezpieczeństwa | 체커기 / 세이프티 카 | Zielflagge / Safety-Car | bandera a cuadros / coche de seguridad |
| full course yellow / one lap to green | жовтий на всю трасу / коло до зеленого | żółta flaga na całym torze / jedno okrążenie do zielonej | 풀 코스 옐로 / 녹색기까지 한 랩 | Gelb auf der ganzen Strecke / noch eine Runde bis Grün | amarilla en toda la pista / una vuelta para la verde |
| furled black flag / start lights | згорнутий чорний прапор / стартові вогні | zwinięta czarna flaga / światła startowe | 말아 든 흑색기 / 스타트 라이트 | eingerollte schwarze Flagge / Startampel | bandera negra enrollada / semáforo de salida |
| car alongside | авто поруч | samochód obok | 옆 차량 | Auto daneben | auto al lado |
| held (a value kept from the last reading) | утримане значення | wartość podtrzymana | 유지된 값 | gehaltener Wert | valor retenido |
| empty (a field with no value) | порожнє | puste | 비어 있음 | leer | vacío |
| front-left / front-right / rear-left / rear-right | переднє ліве / переднє праве / заднє ліве / заднє праве | lewe przednie / prawe przednie / lewe tylne / prawe tylne | 왼쪽 앞 / 오른쪽 앞 / 왼쪽 뒤 / 오른쪽 뒤 | vorne links / vorne rechts / hinten links / hinten rechts | delantera izquierda / delantera derecha / trasera izquierda / trasera derecha |

## Style

- **Українська.** Buttons and commands in the infinitive («Зберегти», «Скасувати»); the user is «ви»;
  quotes «…»; apostrophe ’; page names in quotes and the nominative («на сторінці «Прошивка»»); never
  the letters ы, э, ъ, ё.
- **Polski.** Buttons and commands in the imperative („Zapisz”, „Anuluj”); impersonal messages, the
  second person singular when the user must act; quotes „…”; "firmware" is not inflected.
- **한국어.** Buttons and commands as short nouns ("저장", "취소"); sentences in 합니다체; quotes “…”.
- **Deutsch.** Standard German as written in Germany, with ß; buttons and commands in the infinitive
  („Speichern“, „Abbrechen“); the user is „Sie“; quotes „…“; an English word or an abbreviation in a
  compound takes a hyphen (LED-Streifen, Firmware-Update); das Board, das Dashboard, das Widget.
- **Español.** Neutral Spanish for Spain and Latin America; buttons and commands in the infinitive
  («Guardar», «Cancelar»); the user is «tú», never «vosotros» or «vos»; quotes «…»; always the
  opening ¿ and ¡; «fuente» is only a font and a data source is «origen»; words that differ by
  region are avoided («PC», «archivo», «teléfono»).
- All: keep short labels short, at most a third longer than the English. A number in a message
  without `$plural` goes after a colon («Шарів: {count}») so no ending depends on it.

## Never translate

Product and brand names (Pitrig, SimHub, ESP32, LVGL, game and board names), abbreviations and units
(USB, LED, RGB, GPIO, JSON, RPM, ms, Hz, px, %, KB, MB), anything in backticks or starting with `@PR:`,
file names, keyboard keys and shortcuts, placeholders `{name}`, and the option names of the
configuration format (`json_values` in `configuration/configuration_schema.json`) where a sentence
names the option itself.
