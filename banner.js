// banner pitch: seven players keep the ball moving and close in on the cursor.
// It plays for a few seconds, rests, and wakes up again when someone moves over the banner.
(function () {
    const banner = document.getElementById('banner');
    const canvas = document.getElementById('banner-pitch');
    const draw = canvas.getContext('2d');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');

    // where each player stands, as a share of the banner's width and height
    const HOME = [[.07, .5], [.25, .2], [.25, .82], [.52, .12], [.5, .56], [.56, .9], [.83, .3]];
    const PASS_TIME = 650;
    const HOLD_TIME = 450;

    let width = 0;
    let height = 0;
    let clock = 0;
    let lastFrame = 0;
    let awakeUntil = 0;
    let running = false;
    let cursor = null;
    let from = 0;
    let to = 4;
    let passStart = 0;
    const pull = HOME.map(() => [0, 0]);

    function resize() {
        const scale = Math.min(window.devicePixelRatio || 1, 2);
        width = banner.clientWidth;
        height = banner.clientHeight;
        canvas.width = width * scale;
        canvas.height = height * scale;
        draw.setTransform(scale, 0, 0, scale, 0, 0);
        paint();
    }

    function playerAt(index) {
        const [x, y] = HOME[index];
        return [
            x * width + Math.sin(clock / 1300 + index * 2) * 16 + pull[index][0],
            y * height + Math.cos(clock / 1600 + index * 3) * 14 + pull[index][1],
        ];
    }

    // players near the cursor run at it, the others drift back into shape
    function press() {
        HOME.forEach(([x, y], index) => {
            let target = [0, 0];
            if (cursor) {
                const dx = cursor[0] - x * width;
                const dy = cursor[1] - y * height;
                const distance = Math.hypot(dx, dy) || 1;
                const reach = Math.max(0, 1 - distance / 380) * Math.min(distance, 110);
                target = [dx / distance * reach, dy / distance * reach];
            }
            pull[index][0] += (target[0] - pull[index][0]) * .07;
            pull[index][1] += (target[1] - pull[index][1]) * .07;
        });
    }

    function nextPass() {
        const options = HOME.map((_, index) => index).filter((index) => index !== to && index !== from);
        from = to;
        to = options[Math.floor(Math.random() * options.length)];
        passStart = clock + HOLD_TIME;
    }

    function ballAt() {
        const progress = Math.min(1, Math.max(0, (clock - passStart) / PASS_TIME));
        const eased = 1 - Math.pow(1 - progress, 3);
        const [ax, ay] = playerAt(from);
        const [bx, by] = playerAt(to);
        if (progress === 1) nextPass();
        return [ax + (bx - ax) * eased + 20, ay + (by - ay) * eased + 20];
    }

    function paint() {
        const small = width < 768;
        const size = small ? 15 : 24;
        const middle = width / 2;

        draw.clearRect(0, 0, width, height);
        draw.strokeStyle = '#D6F67A';
        draw.lineWidth = small ? 3 : 4;
        draw.beginPath();
        draw.moveTo(middle, 0);
        draw.lineTo(middle, height);
        draw.moveTo(middle + height * .27, height / 2);
        draw.arc(middle, height / 2, height * .27, 0, Math.PI * 2);
        draw.rect(-10, height * .24, width * .11, height * .52);
        draw.rect(width * .9, height * .24, width * .11, height * .52);
        draw.stroke();

        const ball = ballAt();
        const [ax, ay] = playerAt(from);
        draw.setLineDash([2, 12]);
        draw.lineCap = 'round';
        draw.beginPath();
        draw.moveTo(ax, ay);
        draw.lineTo(ball[0], ball[1]);
        draw.stroke();
        draw.setLineDash([]);

        HOME.forEach((_, index) => {
            const [x, y] = playerAt(index);
            draw.beginPath();
            draw.arc(x, y, size, 0, Math.PI * 2);
            draw.fillStyle = '#E5F9AB';
            draw.fill();
        });

        draw.beginPath();
        draw.arc(ball[0], ball[1], small ? 6 : 9, 0, Math.PI * 2);
        draw.fillStyle = '#ffffff';
        draw.fill();
        draw.strokeStyle = '#0C0C0C';
        draw.lineWidth = 3;
        draw.stroke();
    }

    function frame(now) {
        if (now > awakeUntil) {
            running = false;
            return;
        }
        clock += Math.min(now - lastFrame, 50);
        lastFrame = now;
        press();
        paint();
        requestAnimationFrame(frame);
    }

    function wake(time) {
        if (still.matches) return;
        awakeUntil = performance.now() + time;
        if (running) return;
        running = true;
        lastFrame = performance.now();
        requestAnimationFrame(frame);
    }

    banner.addEventListener('pointermove', (event) => {
        const box = banner.getBoundingClientRect();
        cursor = [event.clientX - box.left, event.clientY - box.top];
        wake(4000);
    });
    banner.addEventListener('pointerleave', () => {
        cursor = null;
    });

    new ResizeObserver(resize).observe(banner);
    wake(5000);
}());
