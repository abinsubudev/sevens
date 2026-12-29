// storage: bookings, players and names stay in this browser
function load(key, fallback) {
    try {
        return JSON.parse(localStorage.getItem('sevens-' + key)) ?? fallback;
    } catch {
        return fallback;
    }
}

function save(key, value) {
    try {
        localStorage.setItem('sevens-' + key, JSON.stringify(value));
    } catch {
        // storage is blocked, the page still works without it
    }
}

const byId = (id) => document.getElementById(id);
const rupees = (amount) => '₹' + amount.toLocaleString('en-IN');

// booking starts

const FIRST_HOUR = 6;
const LAST_HOUR = 23;
const LIGHTS_ON = 18;

let bookings = load('bookings', []);
let players = load('players', 14);
let day = startOfDay(new Date());
let picked = [];
let lastBooking = null;

function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date, count) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + count);
}

function dayKey(date) {
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
}

function dayName(date) {
    return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

function clock(hour) {
    const half = hour % 24 < 12 ? 'am' : 'pm';
    return (hour % 12 || 12) + ' ' + half;
}

function isMine(date, hour) {
    return bookings.some((booking) => booking.day === dayKey(date) && booking.hours.includes(hour));
}

// stands in for a server: the same hours are always taken on the same date
function isTaken(date, hour) {
    const seed = date.getDate() * 7 + date.getMonth() * 3 + hour * 11;
    return seed % 5 === 0 || (hour >= LIGHTS_ON && seed % 3 === 0);
}

function isPast(date, hour) {
    return new Date(date).setHours(hour) <= Date.now();
}

function isFree(date, hour) {
    return !isTaken(date, hour) && !isPast(date, hour) && !isMine(date, hour);
}

function price(hours) {
    return hours.reduce((total, hour) => total + (hour >= LIGHTS_ON ? 1400 : 1000), 0);
}

function timeRange(hours) {
    return clock(hours[0]) + ' to ' + clock(hours[hours.length - 1] + 1);
}

// hours have to follow each other, so anything else starts a new pick
function pickHour(hour) {
    const first = picked[0];
    const last = picked[picked.length - 1];

    if (hour === first) picked.shift();
    else if (hour === last) picked.pop();
    else if (hour === first - 1) picked.unshift(hour);
    else if (hour === last + 1) picked.push(hour);
    else picked = [hour];
}

function makeButton(className, text, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = text;
    button.addEventListener('click', onClick);
    return button;
}

function showDays() {
    const today = startOfDay(new Date());
    const buttons = [0, 1, 2, 3, 4, 5, 6].map((count) => {
        const date = addDays(today, count);
        const button = makeButton('book-day', '', () => {
            day = date;
            picked = [];
            showBooking();
            byId('days').children[count].focus();
        });
        const name = document.createElement('span');
        const number = document.createElement('span');
        name.className = 'book-day-name';
        number.className = 'book-day-number';
        name.textContent = count === 0 ? 'Today' : date.toLocaleDateString('en-IN', { weekday: 'short' });
        number.textContent = date.getDate();
        button.append(name, number);
        button.setAttribute('aria-pressed', dayKey(date) === dayKey(day));
        return button;
    });
    byId('days').replaceChildren(...buttons);
}

function showSlots() {
    const daylight = [];
    const night = [];

    for (let hour = FIRST_HOUR; hour < LAST_HOUR; hour++) {
        const button = makeButton('book-slot', clock(hour), () => {
            pickHour(hour);
            showBooking();
            document.querySelector('[data-hour="' + hour + '"]').focus();
        });
        button.dataset.hour = hour;
        button.setAttribute('aria-pressed', picked.includes(hour));
        if (isMine(day, hour)) {
            button.classList.add('is-mine');
            button.textContent = clock(hour) + ', yours';
        }
        button.disabled = !isFree(day, hour);
        (hour >= LIGHTS_ON ? night : daylight).push(button);
    }

    byId('slots-day').replaceChildren(...daylight);
    byId('slots-night').replaceChildren(...night);
}

function showBill() {
    const total = price(picked);
    const hasPick = picked.length > 0;

    byId('bill-title').textContent = hasPick ? timeRange(picked) : 'No slot yet';
    byId('bill-when').textContent = hasPick ? dayName(day) : 'Pick an hour to see the price.';
    byId('bill-total').textContent = rupees(total);
    byId('bill-each').textContent = rupees(Math.ceil(total / players));
    byId('players-count').textContent = players;
    byId('players-less').disabled = players <= 2;
    byId('players-more').disabled = players >= 22;
    byId('bill-confirm').disabled = !hasPick;
    byId('bill-form').hidden = lastBooking !== null;
    byId('bill-done').hidden = lastBooking === null;
    byId('pick-bar-time').textContent = hasPick ? timeRange(picked) : '';
    byId('pick-bar-price').textContent = rupees(Math.ceil(total / players)) + ' each';
    showPickBar();
}

let billOnScreen = false;

function showPickBar() {
    byId('pick-bar').hidden = billOnScreen || picked.length === 0;
}

new IntersectionObserver(([entry]) => {
    // once the bill has been scrolled past, the bar has done its job
    billOnScreen = entry.isIntersecting || entry.boundingClientRect.top < 0;
    showPickBar();
}).observe(byId('bill'));

function showBooking() {
    if (picked.length) lastBooking = null;
    showDays();
    showSlots();
    showBill();
}

function changePlayers(step) {
    players = Math.min(22, Math.max(2, players + step));
    save('players', players);
    showBill();
}

function confirmBooking() {
    const each = rupees(Math.ceil(price(picked) / players));
    const when = dayName(day) + ', ' + timeRange(picked);
    const message = 'Football at Sevens: ' + when + '. ' + players + ' players, ' + each + ' each. Who’s in?';

    lastBooking = { day: dayKey(day), hours: picked };
    bookings.push(lastBooking);
    save('bookings', bookings);
    byId('done-when').textContent = when;
    byId('done-share').href = 'https://wa.me/?text=' + encodeURIComponent(message);
    picked = [];
    showBooking();
    byId('done-title').focus();
}

byId('players-less').addEventListener('click', () => changePlayers(-1));
byId('players-more').addEventListener('click', () => changePlayers(1));
byId('bill-confirm').addEventListener('click', confirmBooking);

byId('done-cancel').addEventListener('click', () => {
    bookings = bookings.filter((booking) => booking !== lastBooking);
    save('bookings', bookings);
    lastBooking = null;
    showBooking();
    showNext();
});

byId('done-again').addEventListener('click', () => {
    lastBooking = null;
    showBooking();
    showNext();
});

// first free evening hour this week
function findNext() {
    for (let count = 0; count < 7; count++) {
        const date = addDays(startOfDay(new Date()), count);
        for (let hour = LIGHTS_ON; hour < LAST_HOUR; hour++) {
            if (isFree(date, hour)) return { date, hour };
        }
    }
    return null;
}

function showNext() {
    const next = findNext();
    byId('next-time').textContent = next ? clock(next.hour) : 'Full';
    byId('next-day').textContent = next ? dayName(next.date) : 'No evening slots left this week.';
    byId('next-take').hidden = !next;
}

byId('next-take').addEventListener('click', () => {
    const next = findNext();
    if (!next) return;
    day = next.date;
    picked = [next.hour];
    showBooking();
    byId('book').scrollIntoView();
    document.querySelector('[data-hour="' + next.hour + '"]').focus({ preventScroll: true });
});

showBooking();
showNext();

// booking ends

// line-up starts

// each player: how far up the pitch, how far across (both in %)
const SHAPES = {
    '2-3-1': [[8, 50], [28, 28], [28, 72], [54, 18], [54, 50], [54, 82], [80, 50]],
    '3-2-1': [[8, 50], [30, 18], [30, 50], [30, 82], [56, 32], [56, 68], [80, 50]],
    '2-2-2': [[8, 50], [28, 28], [28, 72], [54, 28], [54, 72], [80, 28], [80, 72]],
};

const pitch = byId('pitch');
const upright = window.matchMedia('(max-width: 767.98px)');
let shape = load('shape', '2-3-1');
let spots = load('spots', SHAPES[shape]);
let names = load('players-names', ['', '', '', '', '', '', '']);

// wide screens play left to right, phones play bottom to top
function placePlayer(player, [up, across]) {
    player.style.left = (upright.matches ? across : up) + '%';
    player.style.top = (upright.matches ? 100 - up : across) + '%';
}

function placeAll() {
    pitch.querySelectorAll('.lineup-player').forEach((player, index) => placePlayer(player, spots[index]));
}

function moveTo(index, up, across) {
    spots[index] = [Math.min(94, Math.max(6, up)), Math.min(90, Math.max(10, across))];
    placePlayer(pitch.querySelectorAll('.lineup-player')[index], spots[index]);
    save('spots', spots);
}

function makePlayer(name, index) {
    const player = document.createElement('div');
    const shirt = document.createElement('button');
    const input = document.createElement('input');

    player.className = 'lineup-player';
    shirt.className = 'lineup-shirt';
    shirt.type = 'button';
    shirt.textContent = index + 1;
    shirt.setAttribute('aria-label', 'Player ' + (index + 1) + ', move with the arrow keys');
    input.className = 'lineup-name';
    input.value = name;
    input.placeholder = index === 0 ? 'Keeper' : 'Name';
    input.maxLength = 12;
    input.setAttribute('aria-label', 'Name of player ' + (index + 1));

    input.addEventListener('input', () => {
        names[index] = input.value;
        save('players-names', names);
    });

    shirt.addEventListener('pointerdown', (event) => shirt.setPointerCapture(event.pointerId));
    shirt.addEventListener('pointermove', (event) => {
        if (!shirt.hasPointerCapture(event.pointerId)) return;
        const box = pitch.getBoundingClientRect();
        const x = (event.clientX - box.left) / box.width * 100;
        const y = (event.clientY - box.top) / box.height * 100;
        if (upright.matches) moveTo(index, 100 - y, x);
        else moveTo(index, x, y);
    });

    shirt.addEventListener('keydown', (event) => {
        const steps = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] };
        const step = steps[event.key];
        if (!step) return;
        event.preventDefault();
        const [up, across] = spots[index];
        if (upright.matches) moveTo(index, up - step[1], across + step[0]);
        else moveTo(index, up + step[0], across + step[1]);
    });

    player.append(shirt, input);
    return player;
}

function showShapes() {
    byId('shapes').replaceChildren(...Object.keys(SHAPES).map((name, index) => {
        const button = makeButton('lineup-shape', name, () => {
            shape = name;
            spots = SHAPES[name].map((spot) => [...spot]);
            save('shape', shape);
            save('spots', spots);
            placeAll();
            showShapes();
            byId('shapes').children[index].focus();
        });
        button.setAttribute('aria-pressed', name === shape);
        return button;
    }));
}

pitch.append(...names.map(makePlayer));
upright.addEventListener('change', placeAll);
placeAll();
showShapes();

// bibs: background, number
const BIBS = {
    Lime: ['#BFF133', '#0C0C0C'],
    White: ['#ffffff', '#0C0C0C'],
    Black: ['#0C0C0C', '#ffffff'],
};
let bib = load('bib', 'Lime');

function showBibs() {
    pitch.dataset.bib = bib;
    byId('bibs').replaceChildren(...Object.keys(BIBS).map((name, index) => {
        const button = makeButton('lineup-bib', '', () => {
            bib = name;
            save('bib', bib);
            showBibs();
            byId('bibs').children[index].focus();
        });
        button.style.background = BIBS[name][0];
        button.setAttribute('aria-label', name);
        button.setAttribute('aria-pressed', name === bib);
        return button;
    }));
}

showBibs();

// draws the line-up again on a canvas, upright, at a size that suits a phone screen
function drawLineup() {
    const canvas = document.createElement('canvas');
    const draw = canvas.getContext('2d');
    const [fill, number] = BIBS[bib];
    const area = { x: 60, y: 200, width: 960, height: 1060 };
    canvas.width = 1080;
    canvas.height = 1350;

    draw.fillStyle = '#0C0C0C';
    draw.fillRect(0, 0, 1080, 1350);
    draw.fillStyle = '#BFF133';
    draw.font = '700 84px "Inter Tight"';
    draw.fillText('Line-up', 60, 130);
    draw.fillStyle = '#ffffff';
    draw.font = '500 40px "Inter Tight"';
    draw.textAlign = 'right';
    draw.fillText(shape, 1020, 130);

    draw.fillStyle = '#2D2D2D';
    draw.fillRect(area.x, area.y, area.width, area.height);
    draw.strokeStyle = '#5F5F5F';
    draw.lineWidth = 4;
    draw.strokeRect(area.x, area.y, area.width, area.height);
    draw.strokeRect(290, area.y, 500, 150);
    draw.strokeRect(290, area.y + area.height - 150, 500, 150);
    draw.beginPath();
    draw.moveTo(area.x, 730);
    draw.lineTo(area.x + area.width, 730);
    draw.moveTo(680, 730);
    draw.arc(540, 730, 140, 0, Math.PI * 2);
    draw.stroke();

    draw.textAlign = 'center';
    spots.forEach(([up, across], index) => {
        const x = area.x + across / 100 * area.width;
        const y = area.y + (100 - up) / 100 * area.height;
        draw.beginPath();
        draw.arc(x, y, 50, 0, Math.PI * 2);
        draw.fillStyle = fill;
        draw.fill();
        draw.fillStyle = number;
        draw.font = '700 46px "Inter Tight"';
        draw.fillText(index + 1, x, y + 16);
        draw.fillStyle = '#ffffff';
        draw.font = '500 36px "Inter Tight"';
        draw.fillText(names[index], x, y + 92);
    });
    return canvas;
}

byId('lineup-save').addEventListener('click', () => {
    drawLineup().toBlob((blob) => {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'line-up.png';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    });
});

// line-up ends

// coin toss starts

const coin = byId('toss');

coin.addEventListener('click', () => {
    if (coin.classList.contains('is-spinning')) return;
    const side = Math.random() < .5 ? 'Heads' : 'Tails';
    const wait = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900;

    byId('toss-face').textContent = '';
    byId('toss-result').textContent = 'In the air…';
    coin.classList.add('is-spinning');
    setTimeout(() => {
        coin.classList.remove('is-spinning');
        byId('toss-face').textContent = side;
        byId('toss-result').textContent = side + ' it is.';
    }, wait);
});

// coin toss ends

// match clock starts

const LENGTHS = [20, 25, 30];
let halfLength = load('half', 25);
let half = 1;
let timeLeft = halfLength * 60000;
let endsAt = null;
let ticker = null;

function showClock() {
    const seconds = Math.ceil(timeLeft / 1000);
    const over = timeLeft <= 0;
    const fresh = timeLeft === halfLength * 60000;

    byId('clock-time').textContent = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
    byId('clock-fill').style.width = (1 - timeLeft / (halfLength * 60000)) * 100 + '%';

    const title = over ? (half === 1 ? 'Half time' : 'Full time') : (half === 1 ? 'First half' : 'Second half');
    if (byId('clock-title').textContent !== title) byId('clock-title').textContent = title;

    byId('clock-go').textContent = endsAt ? 'Pause' : over ? 'Start second half' : fresh ? 'Kick off' : 'Carry on';
    byId('clock-go').hidden = over && half === 2;
}

// works from the finish time, so it stays right when the phone slows down a hidden tab
function tick() {
    timeLeft = Math.max(0, endsAt - Date.now());
    if (timeLeft === 0) {
        stopClock();
        navigator.vibrate?.([400, 200, 400]);
    }
    showClock();
}

function stopClock() {
    clearInterval(ticker);
    endsAt = null;
}

function resetClock() {
    stopClock();
    half = 1;
    timeLeft = halfLength * 60000;
    showClock();
}

function showLengths() {
    byId('clock-lengths').replaceChildren(...LENGTHS.map((minutes, index) => {
        const button = makeButton('clock-length', minutes + ' min', () => {
            halfLength = minutes;
            save('half', minutes);
            resetClock();
            showLengths();
            byId('clock-lengths').children[index].focus();
        });
        button.setAttribute('aria-pressed', minutes === halfLength);
        return button;
    }));
}

byId('clock-go').addEventListener('click', () => {
    if (endsAt) {
        tick();
        stopClock();
    } else {
        if (timeLeft <= 0) {
            half = 2;
            timeLeft = halfLength * 60000;
        }
        endsAt = Date.now() + timeLeft;
        ticker = setInterval(tick, 250);
    }
    showClock();
});

byId('clock-reset').addEventListener('click', resetClock);

showLengths();
showClock();

// match clock ends
