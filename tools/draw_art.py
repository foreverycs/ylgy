from math import cos, sin, pi
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / "src" / "art"
INK = "#45382c"


class Picture:
    def __init__(self, width, height, scale):
        self.scale = scale
        self.image = Image.new("RGBA", (width * scale, height * scale))
        self.draw = ImageDraw.Draw(self.image)

    def coords(self, points):
        return [round(value * self.scale) for value in points]

    def oval(self, box, fill, outline=None, width=1):
        self.draw.ellipse(self.coords(box), fill, outline, max(1, round(width * self.scale)))

    def rounded(self, box, radius, fill, outline=None, width=1):
        self.draw.rounded_rectangle(self.coords(box), round(radius * self.scale), fill, outline, max(1, round(width * self.scale)))

    def line(self, points, fill, width):
        scaled = [tuple(self.coords(point)) for point in points]
        size = max(1, round(width * self.scale))
        self.draw.line(scaled, fill, size, joint="curve")
        end_radius = width / 2
        for x, y in (points[0], points[-1]):
            self.oval((x-end_radius, y-end_radius, x+end_radius, y+end_radius), fill)

    def shape(self, points, fill, outline=None, width=1):
        scaled = [tuple(self.coords(point)) for point in points]
        self.draw.polygon(scaled, fill)
        if outline:
            self.line([*points, points[0]], outline, width)

    def curve_points(self, start, segments):
        points = [start]
        for first, second, end in segments:
            x0, y0 = points[-1]
            for step in range(1, 25):
                t = step / 24
                u = 1 - t
                points.append((
                    u**3*x0 + 3*u*u*t*first[0] + 3*u*t*t*second[0] + t**3*end[0],
                    u**3*y0 + 3*u*u*t*first[1] + 3*u*t*t*second[1] + t**3*end[1],
                ))
        return points

    def curve(self, start, segments, fill, width):
        self.line(self.curve_points(start, segments), fill, width)

    def blob(self, start, segments, fill, outline=None, width=1):
        self.shape(self.curve_points(start, segments), fill, outline, width)

    def save_icon(self, name):
        self.image.resize((120, 120), Image.Resampling.LANCZOS).save(OUT / f"{name}.png", optimize=True)


def apple(p):
    p.blob((48, 32), [((30, 19), (14, 30), (14, 50)), ((14, 65), (26, 85), (41, 85)), ((48, 85), (49, 80), (55, 82)), ((69, 92), (84, 67), (85, 51)), ((86, 31), (67, 22), (53, 32)), ((51, 33), (49, 33), (48, 32))], "#e76053", INK, 3.8)
    p.curve((50, 33), [((51, 24), (48, 16), (45, 15))], INK, 4.5)
    p.blob((52, 26), [((50, 15), (66, 11), (74, 14)), ((71, 26), (60, 30), (52, 26))], "#83aa59", INK, 3)
    p.curve((23, 47), [((24, 42), (27, 38), (33, 36))], "#ffab85", 4)
    p.curve((59, 74), [((65, 76), (72, 68), (74, 62))], "#c94d44", 3)


def carrot(p):
    p.blob((60, 38), [((49, 29), (46, 18), (51, 15)), ((56, 10), (65, 20), (67, 25)), ((68, 16), (76, 6), (81, 12)), ((85, 16), (77, 25), (78, 28)), ((83, 23), (91, 22), (91, 28)), ((90, 35), (76, 39), (70, 43))], "#74a663", INK, 3.4)
    p.blob((70, 34), [((59, 27), (47, 31), (39, 40)), ((29, 50), (13, 77), (16, 86)), ((18, 95), (42, 79), (59, 66)), ((75, 55), (80, 42), (70, 34))], "#f5a755", INK, 3.8)
    p.curve((41, 40), [((45, 41), (48, 44), (50, 48))], "#b97040", 3)
    p.curve((32, 53), [((35, 54), (38, 57), (40, 60))], "#b97040", 3)
    p.curve((62, 56), [((61, 53), (59, 51), (56, 50))], "#b97040", 3)


def wheat(p):
    for tip, middle, base in [((28, 20), (34, 49), (52, 86)), ((50, 12), (52, 49), (50, 86)), ((76, 20), (67, 55), (48, 86))]:
        p.line([tip, middle, base], "#9d723a", 4)
        for f in (.24, .42, .61, .80):
            x = tip[0] + (middle[0]-tip[0])*f
            y = tip[1] + (middle[1]-tip[1])*f
            for side in (-1, 1):
                p.blob((x, y+7), [((x+side*11, y+7), (x+side*15, y-2), (x+side*12, y-6)), ((x+side*7, y-7), (x+side*2, y-3), (x, y+7))], "#f3be59", "#9d723a", 1.9)
        p.oval((tip[0]-3, tip[1]-3, tip[0]+3, tip[1]+6), "#f5cd75", "#9d723a", 1.5)
    p.rounded((41, 65, 61, 72), 2, "#88a26a", INK, 2)


def daisy(p):
    p.curve((49, 62), [((56, 66), (54, 78), (49, 89))], "#658a56", 4.5)
    p.blob((51, 84), [((53, 72), (64, 72), (70, 72)), ((68, 82), (60, 86), (51, 84))], "#81a75b", INK, 2.5)
    for index in range(7):
        angle = index * 2*pi/7
        polar = lambda radius, offset: (49 + radius*cos(angle+offset), 43 + radius*sin(angle+offset))
        p.blob(polar(10, -.53), [(polar(29, -.64), polar(34, -.29), polar(34, 0)), (polar(34, .29), polar(28, .64), polar(10, .53))], "#fff8e6", "#7e6950", 2.6)
    p.oval((36, 30, 62, 56), "#f6c960", "#ac7641", 2.8)
    p.oval((41, 35, 46, 40), "#fff0ab")


def bell(p):
    p.blob((45, 24), [((36, 19), (26, 12), (29, 9)), ((36, 6), (46, 10), (51, 17)), ((60, 7), (70, 8), (75, 14)), ((71, 21), (61, 22), (56, 23))], "#81a86a", INK, 3)
    p.oval((43, 69, 59, 89), "#d9913e", INK, 3.4)
    p.blob((18, 68), [((30, 60), (28, 48), (31, 38)), ((33, 29), (41, 22), (51, 22)), ((61, 22), (69, 30), (72, 40)), ((76, 56), (75, 61), (84, 69)), ((86, 74), (80, 76), (76, 76)), ((63, 78), (38, 78), (23, 76)), ((18, 75), (16, 71), (18, 68))], "#f3bf54", INK, 3.8)
    p.curve((40, 45), [((41, 37), (45, 34), (50, 34))], "#ffe6a0", 4.5)
    p.curve((24, 69), [((41, 66), (62, 66), (79, 69))], "#b27b41", 3)


def sheep(p):
    for box in [(11, 37, 37, 59), (63, 37, 89, 59)]:
        p.oval(box, "#61554b", INK, 3.6)
    p.blob((28, 60), [((17, 48), (23, 30), (33, 30)), ((31, 17), (46, 13), (52, 20)), ((62, 13), (74, 23), (70, 31)), ((84, 35), (85, 51), (72, 62)), ((68, 79), (34, 81), (28, 60))], "#fff5de", INK, 3.6)
    p.blob((31, 52), [((31, 43), (39, 38), (48, 42)), ((56, 37), (66, 41), (69, 49)), ((76, 64), (62, 79), (50, 79)), ((37, 79), (26, 64), (31, 52))], "#66594e", INK, 3)
    p.oval((39, 52, 45, 59), "#fff9e8")
    p.oval((55, 52, 61, 59), "#fff9e8")
    p.oval((36, 61, 44, 65), "#e39988")
    p.oval((56, 61, 64, 65), "#e39988")
    p.curve((47, 64), [((48, 68), (53, 68), (54, 64))], "#fff2db", 1.9)
    p.curve((41, 30), [((44, 24), (53, 26), (53, 31))], "#d9c5a2", 2.7)


def milk(p):
    p.blob((28, 31), [((34, 34), (34, 40), (31, 45)), ((20, 60), (20, 80), (31, 84)), ((40, 88), (64, 87), (70, 83)), ((82, 77), (80, 61), (70, 46)), ((65, 39), (65, 35), (73, 31)), ((73, 26), (29, 26), (28, 31))], "#88b9cd", INK, 3.6)
    p.curve((71, 44), [((93, 36), (95, 63), (78, 67))], INK, 5)
    p.curve((73, 44), [((89, 39), (90, 61), (78, 66))], "#82aec0", 2.5)
    p.rounded((29, 21, 71, 32), 4, "#b7d6db", INK, 3.2)
    p.rounded((30, 55, 73, 70), 3, "#f5edcf")
    p.curve((35, 49), [((37, 46), (40, 43), (40, 39))], "#d0e9e5", 3.5)
    p.oval((46, 58, 55, 67), "#f0c45f")


def yarn(p):
    p.curve((68, 76), [((77, 91), (87, 88), (85, 80)), ((82, 73), (74, 79), (88, 80))], "#90616b", 3.4)
    p.oval((17, 15, 83, 82), "#e9a2ad", INK, 3.6)
    p.curve((31, 24), [((35, 46), (55, 67), (73, 70))], "#a86679", 2.8)
    p.curve((39, 20), [((47, 39), (58, 54), (79, 61))], "#a86679", 2.8)
    p.curve((50, 19), [((57, 33), (68, 46), (81, 49))], "#a86679", 2.8)
    p.curve((25, 46), [((33, 61), (45, 73), (56, 78))], "#a86679", 2.8)
    p.curve((68, 25), [((66, 35), (61, 41), (53, 44))], "#fff0dc", 2.2)
    p.curve((74, 31), [((73, 39), (67, 46), (62, 49))], "#f9c8c4", 2.6)


def corn(p):
    p.blob((23, 75), [((22, 61), (43, 31), (59, 19)), ((76, 6), (90, 17), (86, 31)), ((81, 48), (59, 76), (42, 82)), ((28, 89), (22, 84), (23, 75))], "#f5c45c", INK, 3.7)
    for x, y in [(42, 51), (50, 40), (59, 31), (68, 24), (48, 60), (57, 50), (65, 40), (75, 31)]:
        p.oval((x-2, y-2, x+3, y+3), "#d99840")
    p.blob((23, 83), [((11, 70), (24, 51), (29, 46)), ((31, 58), (36, 65), (38, 68)), ((45, 69), (57, 63), (67, 60)), ((58, 79), (37, 91), (23, 83))], "#84a95e", INK, 3.2)


def cabbage(p):
    p.oval((13, 24, 87, 85), "#80a95f", INK, 3.7)
    p.blob((48, 82), [((27, 82), (19, 66), (22, 46)), ((25, 28), (37, 20), (48, 22)), ((61, 14), (72, 28), (73, 45)), ((80, 63), (65, 82), (48, 82))], "#acc879", "#577746", 3)
    p.curve((47, 79), [((33, 66), (31, 49), (35, 36))], "#688b51", 3.5)
    p.curve((48, 78), [((63, 65), (68, 47), (60, 33))], "#688b51", 3.5)
    p.curve((44, 65), [((40, 56), (47, 49), (50, 42))], "#d4e19d", 4)


def brush(p):
    p.rounded((42, 12, 59, 57), 6, "#b97448", INK, 3.5)
    p.rounded((23, 42, 78, 60), 4, "#dc9064", INK, 3.5)
    p.rounded((26, 57, 75, 87), 4, "#eac18b", INK, 3.5)
    for x, y in [(36, 76), (45, 81), (55, 76), (65, 81)]:
        p.line([(x, 62), (x, y)], "#ab7953", 2.7)


def mitten(p):
    p.blob((34, 80), [((33, 71), (19, 60), (18, 50)), ((17, 40), (25, 37), (32, 43)), ((38, 48), (41, 52), (42, 47)), ((37, 26), (45, 15), (59, 16)), ((77, 15), (84, 33), (80, 50)), ((77, 66), (68, 72), (68, 82))], "#bc78a1", INK, 3.7)
    p.rounded((31, 75, 73, 87), 4, "#e7abc0", INK, 3.2)
    p.curve((49, 36), [((48, 29), (53, 24), (59, 24))], "#f5c5d0", 3.4)


def bucket(p):
    p.curve((25, 40), [((22, 8), (78, 8), (75, 40))], INK, 4)
    p.shape([(19, 41), (81, 41), (71, 83), (29, 83)], "#a6a0cf", INK, 3.6)
    p.oval((19, 32, 81, 48), "#d0c7e3", INK, 3.3)
    p.line([(32, 53), (37, 73)], "#e5ddef", 4)
    p.line([(30, 76), (72, 76)], "#817aa7", 2.4)


def scissors(p):
    p.shape([(43, 57), (68, 16), (73, 23), (56, 57), (50, 62)], "#b8ced0", INK, 3.3)
    p.shape([(56, 57), (31, 16), (26, 23), (43, 57), (51, 62)], "#dde3dc", INK, 3.3)
    for x in (18, 56):
        p.oval((x, 55, x+27, 86), "#de8268", INK, 3.5)
        p.oval((x+7, 62, x+20, 79), (0, 0, 0, 0))
    p.oval((46, 49, 54, 57), "#e8ba72", INK, 2)


def spade(p):
    p.curve((61, 28), [((53, 18), (62, 11), (70, 15)), ((78, 18), (77, 25), (70, 29))], INK, 5.5)
    p.line([(64, 26), (44, 60)], INK, 9)
    p.line([(64, 26), (44, 60)], "#be8c58", 5)
    p.blob((28, 54), [((41, 53), (54, 60), (60, 73)), ((52, 88), (34, 92), (22, 85)), ((18, 75), (22, 60), (28, 54))], "#72a99e", INK, 3.6)
    p.curve((30, 65), [((27, 69), (25, 75), (27, 79))], "#b3d6c3", 3)


def stump(p):
    p.shape([(23, 35), (76, 35), (73, 63), (82, 79), (61, 83), (44, 82), (19, 84), (25, 65)], "#bd8154", INK, 3.7)
    p.oval((22, 21, 77, 52), "#e9b77c", INK, 3.4)
    p.oval((34, 29, 65, 44), "#dba06b", "#b47752", 2.5)
    p.oval((44, 33, 55, 40), "#efc792", "#b47752", 1.9)
    p.line([(35, 55), (35, 66), (30, 75)], "#8f5c41", 3)
    p.line([(62, 55), (62, 68), (68, 76)], "#8f5c41", 3)


def grass_pattern():
    p = Picture(420, 680, 2)
    clusters = [
        (34, 105, .75), (126, 86, 1), (309, 121, .85), (394, 91, .7),
        (70, 164, .65), (352, 208, .95), (26, 272, .8), (385, 315, .9),
        (50, 392, .8), (124, 346, .7), (311, 365, .65), (391, 414, .9),
        (30, 480, .9), (125, 479, 1), (212, 523, 1), (333, 475, .85),
        (62, 571, .7), (278, 585, .85), (388, 564, .8), (103, 632, .65),
        (245, 645, .78), (365, 642, .7),
    ]
    for index, (x, y, scale) in enumerate(clusters):
        if index % 3 == 0:
            p.curve((x, y), [
                ((x-4*scale, y-7*scale), (x-4*scale, y-13*scale), (x-1*scale, y-12*scale)),
                ((x+3*scale, y-11*scale), (x+5*scale, y-6*scale), (x+6*scale, y)),
            ], "#5d973e99", 1.7)
            p.line([(x+3*scale, y), (x+1*scale, y-6*scale)], "#5d973e99", 1.6)
        else:
            p.curve((x-8*scale, y), [
                ((x-11*scale, y-7*scale), (x-6*scale, y-10*scale), (x-3*scale, y-4*scale)),
                ((x-4*scale, y-15*scale), (x+2*scale, y-15*scale), (x+3*scale, y-5*scale)),
                ((x+8*scale, y-12*scale), (x+13*scale, y-10*scale), (x+10*scale, y)),
            ], "#5d973e99", 1.8)
    p.image.resize((420, 680), Image.Resampling.LANCZOS).save(OUT / "grass.png", optimize=True)


def tool_icons():
    edge = "#263e47"
    gold = "#ffce54"

    move = Picture(100, 100, 3)
    move.blob((24, 41), [
        ((25, 36), (29, 36), (33, 37)), ((48, 40), (58, 42), (70, 46)),
        ((75, 48), (75, 53), (74, 57)), ((71, 69), (69, 80), (66, 85)),
        ((63, 89), (59, 88), (55, 87)), ((41, 83), (30, 81), (20, 78)),
        ((16, 77), (15, 72), (16, 68)), ((18, 57), (21, 48), (24, 41)),
    ], "#f6aa39", edge, 4.5)
    move.shape([(38, 44), (57, 14), (81, 37), (70, 39), (75, 61), (55, 66), (49, 43)], gold, edge, 4.5)
    move.line([(58, 24), (50, 36)], "#fff0a4", 3)
    move.save_icon("tool-aside")

    undo = Picture(100, 100, 3)
    undo.blob((16, 43), [
        ((16, 35), (19, 27), (20, 19)), ((26, 21), (29, 25), (35, 29)),
        ((63, 13), (91, 30), (89, 57)), ((89, 83), (60, 94), (41, 83)),
        ((35, 80), (33, 74), (38, 69)), ((41, 67), (44, 67), (47, 69)),
        ((58, 76), (75, 69), (75, 55)), ((76, 45), (65, 33), (51, 36)),
        ((54, 40), (58, 44), (60, 49)), ((46, 53), (30, 52), (16, 48)),
        ((14, 47), (15, 45), (16, 43)),
    ], gold, edge, 4.5)
    undo.curve((45, 29), [((58, 24), (69, 27), (77, 34))], "#fff0a4", 3)
    undo.save_icon("tool-undo")

    shuffle = Picture(100, 100, 3)
    shuffle.curve((20, 70), [((35, 65), (43, 37), (73, 29))], edge, 17)
    shuffle.curve((20, 70), [((35, 65), (43, 37), (73, 29))], gold, 9)
    shuffle.shape([(67, 18), (85, 20), (82, 42), (75, 37), (70, 29)], gold, edge, 4)
    shuffle.curve((20, 30), [((35, 35), (43, 63), (73, 71))], edge, 17)
    shuffle.curve((20, 30), [((35, 35), (43, 63), (73, 71))], gold, 9)
    shuffle.shape([(71, 59), (77, 64), (84, 57), (86, 81), (62, 82), (70, 74)], gold, edge, 4)
    shuffle.save_icon("tool-shuffle")


def field():
    p = Picture(1160, 680, 1)
    for y in range(680):
        t = min(y / 430, 1)
        p.draw.line((0, y, 1160, y), tuple(round(a+(b-a)*t) for a, b in zip((193, 225, 229), (239, 243, 202))))
    for x, y, size in [(60, 96, 1), (257, 53, .58), (841, 74, 1.14), (1009, 151, .67)]:
        for a, b, c, d in [(0, 25, 143, 50), (12, 16, 64, 49), (45, 0, 102, 48), (78, 13, 125, 48)]:
            p.oval((x+a*size, y+b*size, x+c*size, y+d*size), "#f6f7df")
    p.blob((0, 302), [((145, 236), (231, 158), (380, 230)), ((534, 315), (587, 194), (752, 225)), ((896, 249), (971, 178), (1160, 218)), ((1170, 467), (1170, 650), (1160, 680)), ((740, 680), (420, 680), (0, 680))], "#a5c79e")
    p.blob((0, 274), [((140, 231), (221, 349), (425, 311)), ((591, 273), (762, 290), (891, 259)), ((990, 236), (1080, 244), (1160, 271)), ((1160, 427), (1160, 573), (1160, 680)), ((796, 680), (342, 680), (0, 680))], "#b8d29b")
    p.blob((0, 390), [((165, 338), (287, 450), (448, 404)), ((649, 345), (832, 421), (1004, 326)), ((1055, 299), (1102, 308), (1160, 298)), ((1160, 465), (1160, 600), (1160, 680)), ((763, 680), (364, 680), (0, 680))], "#c9dca4")
    p.blob((0, 536), [((198, 515), (314, 574), (518, 532)), ((703, 492), (858, 555), (1034, 448)), ((1074, 422), (1120, 426), (1160, 430)), ((1160, 495), (1160, 587), (1160, 680)), ((718, 680), (389, 680), (0, 680))], "#b9d092")
    p.blob((0, 604), [((181, 544), (275, 594), (426, 646)), ((544, 690), (789, 666), (984, 601)), ((1046, 575), (1090, 563), (1160, 570)), ((1160, 610), (1160, 660), (1160, 680)), ((754, 680), (378, 680), (0, 680))], "#a8c480")

    # 远处的谷仓、篱笆和前景花草以棋盘边缘为构图边界。
    for y in (424, 442):
        p.line([(928, y+5), (1132, y-7)], "#eee3b6", 8)
    for x in (927, 959, 1001, 1041, 1086, 1132):
        y = 411 - (x-927)*.055
        p.rounded((x-4, y, x+4, y+40), 3, "#f4ebbf", "#c1ad7b", 1.5)
    p.shape([(968, 405), (968, 334), (1009, 299), (1059, 335), (1059, 402)], "#b87559", "#8f654d", 2)
    p.shape([(1059, 335), (1093, 321), (1093, 391), (1059, 402)], "#99674f", "#8f654d", 2)
    p.shape([(960, 337), (977, 307), (1009, 287), (1043, 311), (1068, 339), (1059, 342), (1008, 309), (967, 342)], "#83544a", "#79594b", 2)
    p.shape([(1009, 287), (1045, 277), (1077, 296), (1098, 322), (1068, 339), (1043, 311)], "#9b624f", "#79594b", 2)
    p.rounded((1001, 362, 1034, 404), 2, "#8a5d4c", "#e5bf92", 3)
    p.line([(1003, 367), (1031, 398)], "#d8a77c", 2)
    p.rounded((1007, 323, 1026, 343), 4, "#f4db9d", "#a67151", 2)
    p.oval((111, 285, 132, 296), "#e6e7bf")
    p.oval((141, 291, 153, 298), "#e6e7bf")

    rng = Random(21)
    for _ in range(146):
        x = rng.randint(0, 1158)
        y = rng.randint(391, 678)
        if 290 < x < 880 and y < 598:
            continue
        height = rng.randint(3, 11)
        shade = rng.choice(["#92ad76", "#a7bf87", "#cfe09e"])
        p.curve((x, y), [((x-1, y-3), (x-3, y-height), (x-6, y-height))], shade, 1.6)
        p.line([(x+1, y), (x+5, y-height-2)], shade, 1.5)
    for x, y, height in [(86, 588, 33), (115, 574, 24), (149, 625, 39), (212, 594, 19), (1034, 586, 22), (1093, 529, 25), (1130, 593, 38)]:
        p.curve((x, y), [((x-4, y-10), (x+4, y-19), (x+5, y-height))], "#78985e", 2)
        for i in range(5):
            angle = i*2*pi/5
            a, b = x+5+4*cos(angle), y-height+4*sin(angle)
            p.oval((a-3, b-3, a+3, b+3), "#fbefc2")
        p.oval((x+2, y-height-3, x+8, y-height+3), "#e4b65b")

    pixels = p.image.load()
    for y in range(680):
        for x in range(1160):
            red, green, blue, alpha = pixels[x, y]
            grain = rng.randint(-6, 6)
            pixels[x, y] = (red+grain, green+grain, blue+grain, alpha)
    p.image.convert("RGB").save(OUT / "field.webp", quality=84, method=6)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for icon in (apple, carrot, wheat, daisy, bell, sheep, milk, yarn, corn, cabbage, brush, mitten, bucket, scissors, spade, stump):
        picture = Picture(100, 100, 3)
        icon(picture)
        picture.save_icon(icon.__name__)
    field()
    grass_pattern()
    tool_icons()
