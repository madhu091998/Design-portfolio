import numpy as np
from PIL import Image, ImageDraw, ImageFilter
W, H = 1600, 900
cream = np.array([248, 243, 238], np.float32)
img = np.tile(cream, (H, W, 1))
def mask(fn, blur):
    m = Image.new('L', (W, H), 0); fn(ImageDraw.Draw(m)); m = m.filter(ImageFilter.GaussianBlur(blur))
    return (np.asarray(m, np.float32) / 255)[..., None]
def paint(col, fn, blur, k):
    global img
    m = mask(fn, blur) * k
    img = img * (1 - m) + np.array(col, np.float32) * m
pink, rose, butter, sage, blue, lilac = (247,182,202), (240,140,172), (246,236,140), (178,198,142), (150,176,206), (212,194,236)
def curve(d, x0, y0, x1, amp, ph, w, n=80):
    pts = [(x0 + (x1-x0)*t, y0 + amp*np.sin(ph + t*3.2)) for t in np.linspace(0, 1, n)]
    d.line(pts, fill=255, width=w, joint='curve')
# broad washes
paint(pink,  lambda d: d.ellipse((180, 60, 1000, 400), fill=255), 120, .75)
paint(pink,  lambda d: d.ellipse((1050, 40, 1700, 420), fill=255), 120, .6)
paint(lilac, lambda d: d.ellipse((1150, 470, 1750, 950), fill=255), 120, .55)
paint(sage,  lambda d: d.ellipse((-150, 480, 520, 1000), fill=255), 110, .8)
paint(pink,  lambda d: d.ellipse((620, 640, 1150, 980), fill=255), 110, .5)
# ribbons: one soft, one a little sharper for depth
paint(butter, lambda d: curve(d, 60, 470, 1250, -120, .3, 80), 60, .85)
paint(blue,   lambda d: d.ellipse((430, 360, 700, 480), fill=255), 50, .3)
paint(blue,   lambda d: curve(d, 1050, 250, 1600, 50, 1.6, 26), 22, .45)
paint(rose,   lambda d: curve(d, 90, 250, 420, 40, 2.2, 24), 24, .55)
paint(rose,   lambda d: curve(d, 1180, 160, 1480, -30, .8, 18), 16, .5)
Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save('/home/user/Design-portfolio/assets/bg/pastel-mist.webp', quality=82, method=6)
