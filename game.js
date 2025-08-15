class QixGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.canvas.width = 800;
        this.canvas.height = 600;
        
        this.gameState = 'idle';
        this.score = 0;
        this.level = 1;
        this.lives = 3;
        this.targetPercentage = 75;
        this.currentPercentage = 0;
        
        this.player = {
            x: 0,
            y: this.canvas.height / 2,
            size: 12,
            speed: 4,
            onBorder: true,
            drawing: false,
            trail: [],
            direction: null
        };
        
        this.qix = {
            points: [],
            speed: 2,
            color: '#ff00ff'
        };
        
        this.sparx = [];
        
        this.filledAreas = [];
        this.borders = this.initializeBorders();
        
        this.keys = {};
        
        this.lastFrameTime = 0;
        this.frameInterval = 1000 / 60;
        
        this.initQix();
        this.initSparx();
        this.setupEventListeners();
    }
    
    initializeBorders() {
        return [
            {x: 0, y: 0},
            {x: this.canvas.width, y: 0},
            {x: this.canvas.width, y: this.canvas.height},
            {x: 0, y: this.canvas.height},
            {x: 0, y: 0}
        ];
    }
    
    initQix() {
        const numPoints = 7;
        for (let i = 0; i < numPoints; i++) {
            this.qix.points.push({
                x: Math.random() * (this.canvas.width - 200) + 100,
                y: Math.random() * (this.canvas.height - 200) + 100,
                vx: (Math.random() - 0.5) * this.qix.speed,
                vy: (Math.random() - 0.5) * this.qix.speed
            });
        }
    }
    
    initSparx() {
        this.sparx = [
            {
                x: this.canvas.width / 2,
                y: 0,
                direction: 1,
                speed: 2,
                onSegment: 0
            }
        ];
        
        if (this.level > 2) {
            this.sparx.push({
                x: this.canvas.width / 2,
                y: this.canvas.height,
                direction: -1,
                speed: 2,
                onSegment: 2
            });
        }
    }
    
    setupEventListeners() {
        window.addEventListener('keydown', (e) => {
            this.keys[e.key] = true;
            
            if (e.key === ' ' && this.gameState === 'playing') {
                e.preventDefault();
                if (!this.player.drawing && this.player.onBorder) {
                    this.startDrawing();
                }
            } else if (e.key === 'Enter') {
                e.preventDefault();
                if (this.gameState === 'idle' || this.gameState === 'gameover') {
                    this.startGame();
                }
            } else if (e.key.toLowerCase() === 'p') {
                e.preventDefault();
                if (this.gameState === 'playing' || this.gameState === 'paused') {
                    this.togglePause();
                }
            } else if (e.key.toLowerCase() === 'r') {
                e.preventDefault();
                if (this.gameState === 'playing' || this.gameState === 'paused') {
                    this.startGame();
                }
            }
        });
        
        window.addEventListener('keyup', (e) => {
            this.keys[e.key] = false;
            
            if (e.key === ' ') {
                if (this.player.drawing) {
                    this.stopDrawing();
                }
            }
        });
        
        document.getElementById('startBtn').addEventListener('click', () => {
            this.startGame();
        });
        
        document.getElementById('pauseBtn').addEventListener('click', () => {
            this.togglePause();
        });
        
        document.getElementById('restartBtn').addEventListener('click', () => {
            this.hideGameOverModal();
            this.startGame();
        });
    }
    
    startGame() {
        this.gameState = 'playing';
        this.score = 0;
        this.level = 1;
        this.lives = 3;
        this.currentPercentage = 0;
        this.filledAreas = [];
        this.player.x = 0;
        this.player.y = this.canvas.height / 2;
        this.player.onBorder = true;
        this.player.drawing = false;
        this.player.trail = [];
        this.player.direction = null;
        
        this.qix.points = [];
        this.initQix();
        this.initSparx();
        
        this.hideGameOverModal();
        this.updateUI();
    }
    
    togglePause() {
        if (this.gameState === 'playing') {
            this.gameState = 'paused';
        } else if (this.gameState === 'paused') {
            this.gameState = 'playing';
            this.gameLoop();
        }
    }
    
    startDrawing() {
        
        this.player.drawing = true;
        this.player.onBorder = false;
        this.player.trail = [{x: this.player.x, y: this.player.y}];
    }
    
    snapPlayerToBorder() {
        const tolerance = 5;
        
        // 外周に近い場合は外周にスナップ
        if (this.player.x <= tolerance) {
            this.player.x = 0;
        } else if (this.player.x >= this.canvas.width - tolerance) {
            this.player.x = this.canvas.width;
        }
        
        if (this.player.y <= tolerance) {
            this.player.y = 0;
        } else if (this.player.y >= this.canvas.height - tolerance) {
            this.player.y = this.canvas.height;
        }
        
        // 塗りつぶし済み領域の境界にスナップ
        if (!this.isOnBorder(this.player.x, this.player.y)) {
            let closestPoint = null;
            let minDistance = Infinity;
            
            for (let area of this.filledAreas) {
                for (let i = 0; i < area.length - 1; i++) {
                    const p1 = area[i];
                    const p2 = area[i + 1];
                    
                    // 線分上の最近点を計算
                    const closest = this.getClosestPointOnSegment(
                        {x: this.player.x, y: this.player.y}, p1, p2
                    );
                    
                    const dist = Math.sqrt(
                        Math.pow(closest.x - this.player.x, 2) + 
                        Math.pow(closest.y - this.player.y, 2)
                    );
                    
                    if (dist < minDistance && dist < tolerance) {
                        minDistance = dist;
                        closestPoint = closest;
                    }
                }
            }
            
            if (closestPoint) {
                this.player.x = closestPoint.x;
                this.player.y = closestPoint.y;
            }
        }
    }
    
    getClosestPointOnSegment(point, p1, p2) {
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        
        if (dx === 0 && dy === 0) {
            return p1;
        }
        
        const t = Math.max(0, Math.min(1, 
            ((point.x - p1.x) * dx + (point.y - p1.y) * dy) / (dx * dx + dy * dy)
        ));
        
        return {
            x: p1.x + t * dx,
            y: p1.y + t * dy
        };
    }
    
    stopDrawing() {
        if (this.player.drawing) {
            const last = this.player.trail[this.player.trail.length - 1];
            const first = this.player.trail[0];
            
            if (last && (this.isOnBorder(last.x, last.y) || this.isOnFilledBorder(last.x, last.y))) {
                if (this.player.trail.length > 2) {
                    this.fillArea(this.player.trail);
                }
                this.player.x = last.x;
                this.player.y = last.y;
                // snapToBorderは外周のみなので、塗りつぶし領域の場合はスキップ
                if (this.isOnBorder(last.x, last.y)) {
                    this.snapToBorder();
                }
            } else {
                this.player.x = first.x;
                this.player.y = first.y;
            }
        }
        this.player.drawing = false;
        this.player.onBorder = true;
        this.player.trail = [];
    }
    
    update() {
        if (this.gameState !== 'playing') return;
        
        this.updatePlayer();
        this.updateQix();
        this.updateSparx();
        this.checkCollisions();
        this.checkLevelComplete();
    }
    
    updatePlayer() {
        let dx = 0;
        let dy = 0;
        let newDirection = null;
        
        if (this.keys['ArrowLeft'] && !this.keys['ArrowRight']) {
            dx = -this.player.speed;
            newDirection = 'left';
        } else if (this.keys['ArrowRight'] && !this.keys['ArrowLeft']) {
            dx = this.player.speed;
            newDirection = 'right';
        } else if (this.keys['ArrowUp'] && !this.keys['ArrowDown']) {
            dy = -this.player.speed;
            newDirection = 'up';
        } else if (this.keys['ArrowDown'] && !this.keys['ArrowUp']) {
            dy = this.player.speed;
            newDirection = 'down';
        }
        
        if (this.player.drawing) {
            if (this.player.direction && newDirection && this.player.direction !== newDirection) {
                const alignedX = Math.round(this.player.x / this.player.speed) * this.player.speed;
                const alignedY = Math.round(this.player.y / this.player.speed) * this.player.speed;
                this.player.x = alignedX;
                this.player.y = alignedY;
                this.player.trail[this.player.trail.length - 1] = {x: alignedX, y: alignedY};
                this.player.direction = newDirection;
            }
            
            const newX = this.player.x + dx;
            const newY = this.player.y + dy;
            
            if (newX >= 0 && newX <= this.canvas.width && 
                newY >= 0 && newY <= this.canvas.height) {
                
                if (!this.isInFilledArea(newX, newY)) {
                    const lastPoint = this.player.trail[this.player.trail.length - 1];
                    if (!lastPoint || newX !== lastPoint.x || newY !== lastPoint.y) {
                        this.player.x = newX;
                        this.player.y = newY;
                        this.player.trail.push({x: newX, y: newY});
                    }
                    
                    if (this.isOnBorder(newX, newY) || this.isOnFilledBorder(newX, newY)) {
                        this.stopDrawing();
                    }
                }
            }
        } else if (this.player.onBorder) {
            const newX = this.player.x + dx;
            const newY = this.player.y + dy;
            
            if (this.isOnBorder(newX, newY) || this.isOnFilledBorder(newX, newY)) {
                this.player.x = Math.max(0, Math.min(this.canvas.width, newX));
                this.player.y = Math.max(0, Math.min(this.canvas.height, newY));
            }
        }
        
        if (newDirection) {
            this.player.direction = newDirection;
        }
    }
    
    updateQix() {
        for (let point of this.qix.points) {
            point.x += point.vx;
            point.y += point.vy;
            
            if (point.x <= 50 || point.x >= this.canvas.width - 50) {
                point.vx = -point.vx;
            }
            if (point.y <= 50 || point.y >= this.canvas.height - 50) {
                point.vy = -point.vy;
            }
            
            if (Math.random() < 0.02) {
                point.vx = (Math.random() - 0.5) * this.qix.speed * 2;
                point.vy = (Math.random() - 0.5) * this.qix.speed * 2;
            }
        }
    }
    
    updateSparx() {
        for (let sparx of this.sparx) {
            const borderPoints = this.getBorderPoints();
            const totalPoints = borderPoints.length;
            
            let currentIndex = Math.floor(sparx.onSegment);
            let nextIndex = (currentIndex + 1) % totalPoints;
            
            const current = borderPoints[currentIndex];
            const next = borderPoints[nextIndex];
            
            const segmentLength = Math.sqrt(
                Math.pow(next.x - current.x, 2) + 
                Math.pow(next.y - current.y, 2)
            );
            
            const progress = sparx.onSegment - currentIndex;
            sparx.x = current.x + (next.x - current.x) * progress;
            sparx.y = current.y + (next.y - current.y) * progress;
            
            sparx.onSegment += (sparx.speed / segmentLength) * sparx.direction;
            
            if (sparx.onSegment >= totalPoints) {
                sparx.onSegment = 0;
            } else if (sparx.onSegment < 0) {
                sparx.onSegment = totalPoints - 0.01;
            }
        }
    }
    
    getBorderPoints() {
        let points = [];
        const step = 20;
        
        for (let x = 0; x <= this.canvas.width; x += step) {
            points.push({x: x, y: 0});
        }
        for (let y = step; y <= this.canvas.height; y += step) {
            points.push({x: this.canvas.width, y: y});
        }
        for (let x = this.canvas.width - step; x >= 0; x -= step) {
            points.push({x: x, y: this.canvas.height});
        }
        for (let y = this.canvas.height - step; y >= step; y -= step) {
            points.push({x: 0, y: y});
        }
        
        return points;
    }
    
    checkCollisions() {
        if (this.player.drawing && this.player.trail.length > 2) {
            for (let i = 1; i < this.qix.points.length; i++) {
                const prev = this.qix.points[i - 1];
                const curr = this.qix.points[i];
                
                for (let j = 1; j < this.player.trail.length; j++) {
                    if (this.lineIntersection(
                        prev, curr,
                        this.player.trail[j - 1], this.player.trail[j]
                    )) {
                        this.loseLife();
                        return;
                    }
                }
            }
        }
        
        for (let sparx of this.sparx) {
            const dist = Math.sqrt(
                Math.pow(this.player.x - sparx.x, 2) + 
                Math.pow(this.player.y - sparx.y, 2)
            );
            
            if (dist < this.player.size) {
                this.loseLife();
                return;
            }
        }
    }
    
    lineIntersection(p1, p2, p3, p4) {
        const x1 = p1.x, y1 = p1.y;
        const x2 = p2.x, y2 = p2.y;
        const x3 = p3.x, y3 = p3.y;
        const x4 = p4.x, y4 = p4.y;
        
        const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
        if (Math.abs(denom) < 0.0001) return false;
        
        const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
        const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom;
        
        return t >= 0 && t <= 1 && u >= 0 && u <= 1;
    }
    
    loseLife() {
        this.lives--;
        this.player.drawing = false;
        this.player.onBorder = true;
        this.player.trail = [];
        this.player.x = 0;
        this.player.y = this.canvas.height / 2;
        
        if (this.lives <= 0) {
            this.gameOver();
        }
        
        this.updateUI();
    }
    
    gameOver() {
        this.gameState = 'gameover';
        this.showGameOverModal();
    }
    
    showGameOverModal() {
        const modal = document.getElementById('gameOverModal');
        document.getElementById('finalScore').textContent = this.score;
        document.getElementById('finalLevel').textContent = this.level;
        modal.classList.add('show');
    }
    
    hideGameOverModal() {
        const modal = document.getElementById('gameOverModal');
        modal.classList.remove('show');
    }
    
    isOnBorder(x, y) {
        const threshold = 2;
        return (x <= threshold || x >= this.canvas.width - threshold ||
                y <= threshold || y >= this.canvas.height - threshold);
    }
    
    isOnFilledBorder(x, y) {
        for (let area of this.filledAreas) {
            for (let i = 1; i < area.length; i++) {
                const p1 = area[i - 1];
                const p2 = area[i];
                
                const dist = this.pointToLineDistance({x, y}, p1, p2);
                if (dist < 5) return true;
            }
        }
        return false;
    }
    
    pointToLineDistance(point, lineP1, lineP2) {
        const A = point.x - lineP1.x;
        const B = point.y - lineP1.y;
        const C = lineP2.x - lineP1.x;
        const D = lineP2.y - lineP1.y;
        
        const dot = A * C + B * D;
        const lenSq = C * C + D * D;
        let param = -1;
        
        if (lenSq !== 0) param = dot / lenSq;
        
        let xx, yy;
        
        if (param < 0) {
            xx = lineP1.x;
            yy = lineP1.y;
        } else if (param > 1) {
            xx = lineP2.x;
            yy = lineP2.y;
        } else {
            xx = lineP1.x + param * C;
            yy = lineP1.y + param * D;
        }
        
        const dx = point.x - xx;
        const dy = point.y - yy;
        
        return Math.sqrt(dx * dx + dy * dy);
    }
    
    snapToBorder() {
        if (this.player.x <= 5) this.player.x = 0;
        if (this.player.x >= this.canvas.width - 5) this.player.x = this.canvas.width;
        if (this.player.y <= 5) this.player.y = 0;
        if (this.player.y >= this.canvas.height - 5) this.player.y = this.canvas.height;
    }
    
    
    fillArea(path) {
        if (path.length < 2) return;
        
        // Qixの重心位置を計算
        const qixPosition = {
            x: this.qix.points.reduce((sum, p) => sum + p.x, 0) / this.qix.points.length,
            y: this.qix.points.reduce((sum, p) => sum + p.y, 0) / this.qix.points.length
        };
        
        // 塗りつぶし領域を作成
        const areas = this.createAreas(path);
        
        for (let area of areas) {
            if (!area || area.length < 3) continue;
            
            // Qixが含まれていない領域を塗りつぶす
            const qixInside = this.pointInPolygon(qixPosition, area);
            
            if (!qixInside) {
                this.filledAreas.push(area);
                
                const areaSize = this.calculatePolygonArea(area);
                const totalArea = this.canvas.width * this.canvas.height;
                const percentage = (areaSize / totalArea) * 100;
                
                this.currentPercentage += percentage;
                this.score += Math.floor(percentage * 100);
                break;
            }
        }
        
        this.updateUI();
    }
    
    createAreas(path) {
        const areas = [];
        const first = path[0];
        const last = path[path.length - 1];
        
        // 両端が外周上にあるか確認
        const firstOnBorder = this.isOnBorder(first.x, first.y);
        const lastOnBorder = this.isOnBorder(last.x, last.y);
        
        if (firstOnBorder && lastOnBorder) {
            // 境界から境界への場合、画面を2つに分割
            const area1 = this.createAreaClockwise(path);
            const area2 = this.createAreaCounterClockwise(path);
            
            if (area1) areas.push(area1);
            if (area2) areas.push(area2);
        } else {
            // 塗りつぶし済み領域からの場合（将来実装）
            console.log("Filled area to border case - not yet implemented");
        }
        
        return areas;
    }
    
    createAreaClockwise(path) {
        const area = [...path];
        const first = path[0];
        const last = path[path.length - 1];
        const w = this.canvas.width;
        const h = this.canvas.height;
        
        // 時計回りで境界を辿る
        const corners = this.getClockwiseCorners(last, first);
        for (let corner of corners) {
            area.push(corner);
        }
        
        // 閉じる
        if (area[area.length - 1].x !== area[0].x || area[area.length - 1].y !== area[0].y) {
            area.push({x: area[0].x, y: area[0].y});
        }
        
        return area;
    }
    
    createAreaCounterClockwise(path) {
        const area = [...path];
        const first = path[0];
        const last = path[path.length - 1];
        const w = this.canvas.width;
        const h = this.canvas.height;
        
        // 反時計回りで境界を辿る
        const corners = this.getCounterClockwiseCorners(last, first);
        for (let corner of corners) {
            area.push(corner);
        }
        
        // 閉じる
        if (area[area.length - 1].x !== area[0].x || area[area.length - 1].y !== area[0].y) {
            area.push({x: area[0].x, y: area[0].y});
        }
        
        return area;
    }
    
    getClockwiseCorners(from, to) {
        const corners = [];
        const w = this.canvas.width;
        const h = this.canvas.height;
        
        // fromとtoの位置を判定
        const fromEdge = this.getEdge(from);
        const toEdge = this.getEdge(to);
        
        if (fromEdge === toEdge) {
            // 同じ辺の場合（Uターン）
            // より短い経路で接続
            return this.getDirectConnection(from, to);
        }
        
        // 異なる辺の場合、時計回りで接続
        let current = fromEdge;
        let currentPoint = from;
        
        while (current !== toEdge) {
            // 次のコーナーを追加
            const corner = this.getNextCornerClockwise(current, currentPoint);
            corners.push(corner);
            currentPoint = corner;
            current = this.getNextEdgeClockwise(current);
        }
        
        // 最終点への接続
        corners.push(...this.getDirectConnection(currentPoint, to));
        
        return corners;
    }
    
    getCounterClockwiseCorners(from, to) {
        const corners = [];
        const w = this.canvas.width;
        const h = this.canvas.height;
        
        // fromとtoの位置を判定
        const fromEdge = this.getEdge(from);
        const toEdge = this.getEdge(to);
        
        if (fromEdge === toEdge) {
            // 同じ辺の場合（Uターン）
            // より長い経路で接続（画面全体を回る）
            let current = fromEdge;
            let currentPoint = from;
            
            // 全周を回る
            for (let i = 0; i < 4; i++) {
                const corner = this.getNextCornerCounterClockwise(current, currentPoint);
                corners.push(corner);
                currentPoint = corner;
                current = this.getNextEdgeCounterClockwise(current);
            }
            
            // 最終点への接続
            corners.push(...this.getDirectConnection(currentPoint, to));
        } else {
            // 異なる辺の場合、反時計回りで接続
            let current = fromEdge;
            let currentPoint = from;
            
            while (current !== toEdge) {
                const corner = this.getNextCornerCounterClockwise(current, currentPoint);
                corners.push(corner);
                currentPoint = corner;
                current = this.getNextEdgeCounterClockwise(current);
            }
            
            // 最終点への接続
            corners.push(...this.getDirectConnection(currentPoint, to));
        }
        
        return corners;
    }
    
    getEdge(point) {
        const tolerance = 3;
        const w = this.canvas.width;
        const h = this.canvas.height;
        
        if (Math.abs(point.y) <= tolerance) return 'top';
        if (Math.abs(point.x - w) <= tolerance) return 'right';
        if (Math.abs(point.y - h) <= tolerance) return 'bottom';
        if (Math.abs(point.x) <= tolerance) return 'left';
        
        return null;
    }
    
    getNextEdgeClockwise(edge) {
        const edges = ['top', 'right', 'bottom', 'left'];
        const index = edges.indexOf(edge);
        return edges[(index + 1) % 4];
    }
    
    getNextEdgeCounterClockwise(edge) {
        const edges = ['top', 'right', 'bottom', 'left'];
        const index = edges.indexOf(edge);
        return edges[(index + 3) % 4];
    }
    
    getNextCornerClockwise(edge, from) {
        const w = this.canvas.width;
        const h = this.canvas.height;
        
        switch (edge) {
            case 'top': return {x: w, y: 0};
            case 'right': return {x: w, y: h};
            case 'bottom': return {x: 0, y: h};
            case 'left': return {x: 0, y: 0};
        }
    }
    
    getNextCornerCounterClockwise(edge, from) {
        const w = this.canvas.width;
        const h = this.canvas.height;
        
        switch (edge) {
            case 'top': return {x: 0, y: 0};
            case 'right': return {x: w, y: 0};
            case 'bottom': return {x: w, y: h};
            case 'left': return {x: 0, y: h};
        }
    }
    
    getDirectConnection(from, to) {
        const fromEdge = this.getEdge(from);
        const toEdge = this.getEdge(to);
        
        if (fromEdge === toEdge) {
            // 同じ辺上の場合、直接接続
            return [];
        }
        
        // 異なる辺の場合、L字型に接続
        const corners = [];
        
        if ((fromEdge === 'top' || fromEdge === 'bottom') && 
            (toEdge === 'left' || toEdge === 'right')) {
            // 水平辺から垂直辺へ
            corners.push({x: to.x, y: from.y});
        } else if ((fromEdge === 'left' || fromEdge === 'right') && 
                   (toEdge === 'top' || toEdge === 'bottom')) {
            // 垂直辺から水平辺へ
            corners.push({x: from.x, y: to.y});
        }
        
        return corners;
    }
    
    
    
    
    
    pointInPolygon(point, polygon) {
        let inside = false;
        
        for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
            const xi = polygon[i].x, yi = polygon[i].y;
            const xj = polygon[j].x, yj = polygon[j].y;
            
            const intersect = ((yi > point.y) !== (yj > point.y)) &&
                (point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi);
            
            if (intersect) inside = !inside;
        }
        
        return inside;
    }
    
    calculatePolygonArea(polygon) {
        if (polygon.length < 3) return 0;
        
        let area = 0;
        const n = polygon.length;
        
        for (let i = 0; i < n - 1; i++) {
            const j = (i + 1) % n;
            area += polygon[i].x * polygon[j].y;
            area -= polygon[j].x * polygon[i].y;
        }
        
        return Math.abs(area / 2);
    }
    
    isInFilledArea(x, y) {
        for (let area of this.filledAreas) {
            if (this.pointInPolygon({x, y}, area)) {
                return true;
            }
        }
        return false;
    }
    
    checkLevelComplete() {
        if (this.currentPercentage >= this.targetPercentage) {
            this.level++;
            this.score += 1000 * this.level;
            this.currentPercentage = 0;
            this.filledAreas = [];
            this.qix.speed += 0.5;
            this.qix.points = [];
            this.initQix();
            this.initSparx();
            this.player.x = 0;
            this.player.y = this.canvas.height / 2;
            this.player.onBorder = true;
            this.player.drawing = false;
            this.player.trail = [];
            this.updateUI();
        }
    }
    
    updateUI() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('level').textContent = this.level;
        document.getElementById('lives').textContent = this.lives;
        document.getElementById('area').textContent = Math.floor(this.currentPercentage);
    }
    
    render() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.ctx.save();
        for (let area of this.filledAreas) {
            this.ctx.fillStyle = 'rgba(0, 255, 255, 0.4)';
            this.ctx.strokeStyle = '#00ffff';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.moveTo(area[0].x, area[0].y);
            for (let i = 1; i < area.length; i++) {
                this.ctx.lineTo(area[i].x, area[i].y);
            }
            this.ctx.closePath();
            this.ctx.fill();
            this.ctx.stroke();
        }
        this.ctx.restore();
        
        this.ctx.strokeStyle = '#00ffff';
        this.ctx.lineWidth = 3;
        this.ctx.strokeRect(2, 2, this.canvas.width - 4, this.canvas.height - 4);
        
        this.ctx.strokeStyle = this.qix.color;
        this.ctx.lineWidth = 3;
        this.ctx.shadowColor = this.qix.color;
        this.ctx.shadowBlur = 10;
        
        for (let i = 0; i < this.qix.points.length; i++) {
            const curr = this.qix.points[i];
            const next = this.qix.points[(i + 1) % this.qix.points.length];
            
            this.ctx.beginPath();
            this.ctx.moveTo(curr.x, curr.y);
            this.ctx.lineTo(next.x, next.y);
            this.ctx.stroke();
        }
        
        this.ctx.shadowBlur = 0;
        
        for (let sparx of this.sparx) {
            this.ctx.fillStyle = '#ff0000';
            this.ctx.shadowColor = '#ff0000';
            this.ctx.shadowBlur = 10;
            this.ctx.beginPath();
            this.ctx.arc(sparx.x, sparx.y, 6, 0, Math.PI * 2);
            this.ctx.fill();
        }
        
        this.ctx.shadowBlur = 0;
        
        if (this.player.drawing && this.player.trail.length > 0) {
            this.ctx.strokeStyle = '#ffff00';
            this.ctx.lineWidth = 3;
            this.ctx.beginPath();
            this.ctx.moveTo(this.player.trail[0].x, this.player.trail[0].y);
            for (let i = 1; i < this.player.trail.length; i++) {
                this.ctx.lineTo(this.player.trail[i].x, this.player.trail[i].y);
            }
            this.ctx.stroke();
        }
        
        this.ctx.save();
        this.ctx.fillStyle = this.player.drawing ? '#ffff00' : '#00ff00';
        this.ctx.strokeStyle = '#000';
        this.ctx.shadowColor = this.player.drawing ? '#ffff00' : '#00ff00';
        this.ctx.shadowBlur = 10;
        this.ctx.lineWidth = 2;
        
        const px = Math.max(this.player.size/2, Math.min(this.canvas.width - this.player.size/2, this.player.x));
        const py = Math.max(this.player.size/2, Math.min(this.canvas.height - this.player.size/2, this.player.y));
        
        this.ctx.fillRect(
            px - this.player.size / 2,
            py - this.player.size / 2,
            this.player.size,
            this.player.size
        );
        this.ctx.strokeRect(
            px - this.player.size / 2,
            py - this.player.size / 2,
            this.player.size,
            this.player.size
        );
        this.ctx.restore();
    }
    
    gameLoop(currentTime) {
        const deltaTime = currentTime - this.lastFrameTime;
        
        if (deltaTime >= this.frameInterval) {
            if (this.gameState === 'playing') {
                this.update();
                this.render();
            } else if (this.gameState === 'idle' || this.gameState === 'paused') {
                this.render();
            }
            
            this.lastFrameTime = currentTime - (deltaTime % this.frameInterval);
        }
        
        requestAnimationFrame((time) => this.gameLoop(time));
    }
}

const game = new QixGame();
requestAnimationFrame((time) => game.gameLoop(time));