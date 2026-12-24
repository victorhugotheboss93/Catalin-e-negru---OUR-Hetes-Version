// sandbox.js - Modul Sandbox (Pixel Physics / Soviet Edition V2 + Ultramarin Naukograd BGM)
// + Explozii roșu-portocalii + NPC Hetes Gydus + Bossu Verde + Boykisser Soldat Sovietic
// + Boykisser Proletar + Baricade + Fabrici + Auto-save + Pan/Hartă mărită + Ușă
// + GULAG ȘTERS
// + Categorie nouă: Obiecte & Clădiri
// + gy = poziția PICIOARELOR (integer) — FĂRĂ tremur
// + Bară de pan jos + canvas mai mic decât grid-ul
// + Boykisser + Proletar = aliați (nu se atacă între ei)
// + Fabrica construită de tine = 10s/stagiu; construită de proletari = necesită proletari
// + Baricadă cu 2 variante (left/right) + mutare direcție
// + Proletari cu pauze (7 min)
// + Ușă care se deschide pentru NPC-uri
(() => {
    const canvas = document.getElementById('gameCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    // ========== SUNETE ==========
    const sndSandboxBgm = new Audio('ultramarin - naukograd.mp3');
    sndSandboxBgm.loop = true;
    sndSandboxBgm.volume = 0.7;

    const sndExplosion = new Audio('st explosion sound6.mp3');
    sndExplosion.volume = 0.8;

    const sndLaserEyes = new Audio('HETUS LASER EYES.mp3');
    sndLaserEyes.volume = 0.85;

    const sndGydusBark = new Audio('CÂINELE LATRĂ URSUL MERGE.mp3');
    sndGydusBark.volume = 0.85;

    const sndGun = new Audio('gun.mp3');
    sndGun.volume = 0.8;

    const sndMeow2 = new Audio('boykisser-meow (2).mp3');
    sndMeow2.volume = 0.7;

    const sndMeow1 = new Audio('boykisser-meow(1).mp3');
    sndMeow1.volume = 0.7;

    function playSound(audio) {
        try {
            if (audio.paused || audio.ended) {
                audio.currentTime = 0;
                audio.play().catch(() => {});
            }
        } catch (e) {}
    }

    function playSoundOverlap(audio) {
        try {
            const clone = audio.cloneNode();
            clone.volume = audio.volume;
            clone.play().catch(() => {});
        } catch (e) {}
    }

    // ========== IMAGINI NPC ==========
    const imgHetesFront = new Image(); imgHetesFront.src = 'hetes-front.png';
    const imgHetesLaser = new Image(); imgHetesLaser.src = 'laser-mad-gydus.png';
    const imgBossLeft = new Image(); imgBossLeft.src = 'boss_left.png';
    const imgBossRight = new Image(); imgBossRight.src = 'boss_right.png';
    const imgBoyLeft = new Image(); imgBoyLeft.src = 'boykisser-soviet-soldier-left.png';
    const imgBoyRight = new Image(); imgBoyRight.src = 'boykisser-soviet-soldier-right.png';
    const imgBoyAkLeft = new Image(); imgBoyAkLeft.src = 'boykisser-soviet-soldier-ak-left.png';
    const imgBoyAkRight = new Image(); imgBoyAkRight.src = 'boykisser-soviet-soldier-ak-right.png';
    const imgProletarLeft = new Image(); imgProletarLeft.src = 'boykisser-proletar-left.png';
    const imgProletarRight = new Image(); imgProletarRight.src = 'boykisser-proletar-right.png';
    const imgProletarWorkLeft = new Image(); imgProletarWorkLeft.src = 'boykisser-proletar-left-work.png';
    const imgProletarWorkRight = new Image(); imgProletarWorkRight.src = 'boykisser-proletar-right-work.png';
    const imgAmmo = new Image(); imgAmmo.src = 'ammo.png';
    const imgBaricadaLeft = new Image(); imgBaricadaLeft.src = 'baricada-stanga.png';
    const imgBaricadaRight = new Image(); imgBaricadaRight.src = 'baricada-dreapta.png';
    const imgFabrica0 = new Image(); imgFabrica0.src = 'fabrica(stagiul-1).png';
    const imgFabrica1 = new Image(); imgFabrica1.src = 'fabrica(stagiul-2).png';
    const imgFabrica2 = new Image(); imgFabrica2.src = 'fabrica(stagiul-3).png';
    const imgFabrica3 = new Image(); imgFabrica3.src = 'fabrica.png';
    const imgUsaInchisa = new Image(); imgUsaInchisa.src = 'usa-inchisa.png';
    const imgUsaDeschisa = new Image(); imgUsaDeschisa.src = 'usa-deschisa.png';

    const GRID_WIDTH = 4000;
    const GRID_HEIGHT = 144;
    const PIXEL_SIZE = 5;

    // ========== CAMERA / PAN ==========
    // Canvas-ul vizibil e mai mic decât grid-ul total — afișăm o fereastră
    const VIEW_W = Math.min(200, GRID_WIDTH);   // 200 celule vizibile din 256
    const VIEW_H = Math.min(144, GRID_HEIGHT);   // 100 celule vizibile din 144
    let cameraX = 0;
    let cameraY = 0;
    let isPanning = false;
    let panStartX = 0, panStartY = 0;
    let panStartCamX = 0, panStartCamY = 0;

    const CATEGORIES = {
        SOLIDS: "Solide & Structuri",
        LIQUIDS: "Lichide",
        GASES: "Gaze",
        FIRE_ENERGY: "Foc & Energie",
        SOVIET: "URSS / Comunism Sovietic",
        TOOLS: "Unelte",
        NPC: "NPC / Inamici",
        OBJECTS: "Obiecte & Clădiri"
    };

    const MATERIALS = {
        EMPTY:      { id: 0, name: "Gumă", color: "#111111", category: CATEGORIES.TOOLS, type: "empty" },
        PAMANT:     { id: 1, name: "Pământ", color: "#8b5a2b", category: CATEGORIES.SOLIDS, type: "sand" },
        NISIP:      { id: 2, name: "Nisip", color: "#e2b714", category: CATEGORIES.SOLIDS, type: "sand" },
        PIATRA:     { id: 3, name: "Piatră", color: "#718093", category: CATEGORIES.SOLIDS, type: "solid_fixed" },
        LEMN:       { id: 4, name: "Lemn", color: "#a0522d", category: CATEGORIES.SOLIDS, type: "solid_fixed", flammable: true },
        METAL:      { id: 5, name: "Metal", color: "#b2bec3", category: CATEGORIES.SOLIDS, type: "solid_fixed", conductive: true },
        IARBA:      { id: 6, name: "Iarbă", color: "#2ecc71", category: CATEGORIES.SOLIDS, type: "sand", flammable: true },
        FLOARE:     { id: 7, name: "Floare", color: "#e84393", category: CATEGORIES.SOLIDS, type: "sand", flammable: true },

        APA:        { id: 8, name: "Apă", color: "#3498db", category: CATEGORIES.LIQUIDS, type: "liquid" },
        ULEI:       { id: 9, name: "Ulei", color: "#f1c40f", category: CATEGORIES.LIQUIDS, type: "liquid", flammable: true },

        ABUR:       { id: 10, name: "Abur", color: "#dfe6e9", category: CATEGORIES.GASES, type: "gas" },

        FOC:        { id: 12, name: "Foc Agresiv", color: "#ff4757", category: CATEGORIES.FIRE_ENERGY, type: "fire", life: 35 },
        FURTUNA:    { id: 13, name: "Nor Furtună", color: "#6c5ce7", category: CATEGORIES.FIRE_ENERGY, type: "storm", life: 9000 },
        PLOAIE:     { id: 21, name: "Picătură Ploaie", color: "#a8d8ea", category: CATEGORIES.FIRE_ENERGY, type: "rain", life: 60 },

        STALINIUM:  { id: 14, name: "Stalinium (Indestructibil)", color: "#4a5568", category: CATEGORIES.SOVIET, type: "indestructible", indestructible: true, dynamicColor: true },
        VODKA:      { id: 16, name: "Vodka", color: "#dcdde1", category: CATEGORIES.SOVIET, type: "liquid", flammable: true },
        CARTOF:     { id: 17, name: "Cartof", color: "#a06932", category: CATEGORIES.SOVIET, type: "sand", flammable: true },
        STEAG_R:    { id: 18, name: "Steag Roșu", color: "#ea2027", category: CATEGORIES.SOVIET, type: "solid_fixed", flammable: true },

        LASER:      { id: 19, name: "Laser Mega-Tăietor", color: "#00cec9", category: CATEGORIES.TOOLS, type: "tool_beam" },
        FULGER:     { id: 20, name: "Fulger", color: "#ffeaa7", category: CATEGORIES.FIRE_ENERGY, type: "tool_beam" },
        STERGATOR:  { id: 31, name: "Ștergător", color: "#636e72", category: CATEGORIES.TOOLS, type: "tool_delete" },

        NPC_HETES:  { id: 22, name: "Hetes Gydus", color: "#ff6b6b", category: CATEGORIES.NPC, type: "npc_spawn" },
        NPC_BOSS:   { id: 23, name: "Bossu Verde", color: "#2ecc71", category: CATEGORIES.NPC, type: "npc_spawn" },
        NPC_BOY:    { id: 24, name: "Boykisser Soldat", color: "#f368e0", category: CATEGORIES.NPC, type: "npc_spawn" },
        NPC_PROLETAR:{ id: 26, name: "Boykisser Proletar", color: "#e17055", category: CATEGORIES.NPC, type: "npc_spawn" },

        AMMO_BOX:   { id: 25, name: "Ammo Box", color: "#f39c12", category: CATEGORIES.OBJECTS, type: "object_spawn" },
        BARICADA_L: { id: 27, name: "Baricadă Stânga", color: "#7f8c8d", category: CATEGORIES.OBJECTS, type: "barricade_spawn" },
        BARICADA_R: { id: 29, name: "Baricadă Dreapta", color: "#95a5a6", category: CATEGORIES.OBJECTS, type: "barricade_spawn" },
        FABRICA:    { id: 28, name: "Fabrică", color: "#c0392b", category: CATEGORIES.OBJECTS, type: "factory_spawn" },
        USA:        { id: 30, name: "Ușă", color: "#8e6e3c", category: CATEGORIES.OBJECTS, type: "door_spawn" }
    };

    const BY_ID = {};
    Object.values(MATERIALS).forEach(m => { BY_ID[m.id] = m; });

    const EMPTY_CELL = () => ({ id: 0, life: 0, color: null });

    let grid = createGrid();
    let nextGrid = createGrid();
    let currentMaterial = MATERIALS.PAMANT;
    let brushSize = 3;
    let isMouseDown = false;
    let mouseX = 0, mouseY = 0;
    let isPaused = false;
    let currentSaveSlot = 'slot_1';
    let selectedButton = null;

    // ========== NPC / ENTITĂȚI ==========
    let npcs = [];
    let projectiles = [];
    let explosions = [];
    let laserBeams = [];
    let particles = [];
    let ammoBoxes = [];
    let factories = [];
    let baricades = [];
    let marks = [];   // simboluri teritoriale
    let doors = [];   // uși: { gx, gy, open: false, openTimer: 0 }

    function createGrid() {
        let g = new Array(GRID_HEIGHT);
        for (let y = 0; y < GRID_HEIGHT; y++) {
            g[y] = new Array(GRID_WIDTH).fill(0).map(() => EMPTY_CELL());
        }
        return g;
    }

    // ========== HELPERE CELULE ==========
    function isSolidId(cid) {
        if (cid <= 0) return false;
        const mat = BY_ID[cid];
        if (!mat) return false;
        return mat.type === 'solid_fixed' || mat.type === 'sand' || mat.type === 'indestructible';
    }

    function isSolidCell(gx, gy) {
        const ix = Math.floor(gx);
        const iy = Math.floor(gy);
        if (ix < 0 || ix >= GRID_WIDTH) return true;
        if (iy < 0) return false;
        if (iy >= GRID_HEIGHT) return true;
        return isSolidId(grid[iy][ix].id);
    }

    function isWaterCell(gx, gy) {
        const ix = Math.floor(gx);
        const iy = Math.floor(gy);
        if (ix < 0 || ix >= GRID_WIDTH || iy < 0 || iy >= GRID_HEIGHT) return false;
        const cid = grid[iy][ix].id;
        return cid === MATERIALS.APA.id || cid === MATERIALS.VODKA.id || cid === MATERIALS.ULEI.id;
    }

    const DOOR_H = 24, BAR_H = 12;
    function getBarricadeAt(gx, gy) {
        const ix = Math.floor(gx), iy = Math.floor(gy);
        return baricades.find(b => Math.abs(b.gx - ix) <= 1 && iy <= b.gy && iy > b.gy - BAR_H) || null;
    }
    function getDoorAt(gx, gy) {
        const ix = Math.floor(gx), iy = Math.floor(gy);
        return doors.find(d => Math.abs(d.gx - ix) <= 1 && iy <= d.gy && iy > d.gy - DOOR_H) || null;
    }
    // ușa oprește tot (și deschisă); baricada oprește doar dintr-o parte
    function blocksShot(x, y, dx) {
        if (getDoorAt(x, y)) return true;
        const b = getBarricadeAt(x, y);
        return !!b && ((b.dir === 'left' && dx > 0) || (b.dir === 'right' && dx < 0));
    }
    const eyeY = n => n.gy - (n.type === 'boss' ? 10 : 7);
    const bodyDist = (n, x, y) => Math.hypot(n.gx - x, y - Math.max(n.gy - n.height + 3, Math.min(n.gy, y)));
    const samePlace = (a, b) => (a.inFactory || null) === (b.inFactory || null);
    const canSee = (a, b) => samePlace(a, b) && hasLineOfSight(a.gx, eyeY(a), b.gx, eyeY(b));
    const isFloor = (x, y) => isSolidCell(x, y) || isWaterCell(x, y);

    // Verifică dacă o ușă blochează mișcarea (e închisă)
    function isDoorBlocking(gx, gy) {
        const door = getDoorAt(gx, gy);
        if (!door) return false;
        return !door.open;
    }

    // ========== LINE OF SIGHT ==========
    function hasLineOfSight(x0, y0, x1, y1) {
        const dx = x1 - x0;
        const dy = y1 - y0;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 0.5) return true;
        const steps = Math.ceil(dist * 2);
        const skipStart = 1.5;
        const skipEnd = 1.0;

        for (let i = 1; i <= steps; i++) {
            const t = i / steps;
            const x = x0 + dx * t;
            const y = y0 + dy * t;
            const ix = Math.floor(x);
            const iy = Math.floor(y);
            if (ix < 0 || ix >= GRID_WIDTH || iy < 0 || iy >= GRID_HEIGHT) continue;
            if (blocksShot(ix, iy, dx)) return false;
            if (t * dist < skipStart || (1 - t) * dist < skipEnd) continue;
            const cid = grid[iy][ix].id;
            if (cid === 0) continue;
            const mat = BY_ID[cid];
            if (!mat) continue;
            if (mat.type === 'solid_fixed' || mat.type === 'sand' || mat.type === 'indestructible') {
                return false;
            }
        }
        return true;
    }

    // ========== EXPLOZII ==========
    function triggerExplosion(gx, gy, radius, damageNpcs = true, from = null) {
        explosions.push({ x: gx, y: gy, radius: radius, age: 0, maxAge: 18 });

        for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist > radius) continue;
                const nx = gx + dx;
                const ny = gy + dy;
                if (nx < 0 || nx >= GRID_WIDTH || ny < 0 || ny >= GRID_HEIGHT) continue;
                const cell = grid[ny][nx];
                if (cell.id === MATERIALS.STALINIUM.id) continue;
                if (cell.id === 0) continue;

                const chance = 1 - (dist / radius);
                if (Math.random() < chance) {
                    grid[ny][nx] = EMPTY_CELL();
                    nextGrid[ny][nx] = EMPTY_CELL();
                }
            }
        }

        for (let i = 0; i < radius * 4; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 0.3 + Math.random() * 1.5;
            particles.push({
                x: gx, y: gy,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 15 + (Math.random() * 15 | 0),
                maxLife: 30,
                color: Math.random() < 0.5 ? '#ff4757' : '#ffa502',
                size: 1 + Math.random() * 2
            });
        }

        if (damageNpcs) {
            for (const npc of npcs) {
                if (from && (!samePlace(from, npc) || !hasLineOfSight(from.x, from.y, npc.gx, eyeY(npc)))) continue;
                const dist = Math.sqrt((npc.gx - gx) ** 2 + ((npc.gy - 0.5) - gy) ** 2);
                if (dist <= radius) {
                    npc.hp -= Math.floor(30 * (1 - dist / radius));
                    npc.hitFlash = 8;
                    onNpcDamaged(npc);
                    if (npc.hp <= 0) npc.dead = true;
                }
            }
        }

        playSound(sndExplosion);
    }

    // ========== HOOK: NPC RĂNIT ==========
    function onNpcDamaged(npc) {
        if (npc.type === 'boykisser') {
            if (npc.meowHurtCooldown <= 0) {
                playSound(sndMeow1);
                npc.meowHurtCooldown = 60;
            }
        }
    }

    // ========== NPC SPAWN ==========
    function spawnNpc(type, gx, gy) {
        let sx = Math.floor(gx);
        let sy = Math.floor(gy);

        let tries = 0;
        while (isSolidCell(sx, sy) && sy > 0 && tries < 200) { sy--; tries++; }
        while (sy < GRID_HEIGHT - 1 && !isSolidCell(sx, sy + 1)) sy++;

        if (type === 'hetes') {
            npcs.push({
                type: 'hetes', name: 'Hetes Gydus',
                gx: sx, gy: sy,
                hp: 150, maxHp: 150,
                facing: 1, state: 'idle',
                attackCooldown: 0, attackTimer: 0, hitFlash: 0,
                speed: 0.25, runSpeed: 0.55, isRunning: false,
                dead: false,
                laserEyes: false,
                laserTargetX: 0, laserTargetY: 0, laserDuration: 0,
                bobPhase: Math.random() * Math.PI * 2,
                vyVel: 0, onGround: false, inWater: false,
                gravity: 0.15,
                jumpCooldown: 0, stepCooldown: 0, stepUpMax: 6,
                unstickTimer: 0, stuckTimer: 0,
                wanderDir: Math.random() < 0.5 ? -1 : 1,
                wanderTimer: 60 + (Math.random() * 120 | 0),
                meleeCooldown: 0, meleeDamage: 8,
                moving: false, height: 16
            });
        } else if (type === 'boss') {
            npcs.push({
                type: 'boss', name: 'Bossu Verde',
                gx: sx, gy: sy,
                hp: 400, maxHp: 400,
                facing: 1, state: 'idle',
                attackCooldown: 60, attackTimer: 0, hitFlash: 0,
                speed: 0.15, runSpeed: 0.4, isRunning: false,
                dead: false,
                bossMode: 'rocket', bossModeTimer: 120,
                swordSwing: 0, swordCooldown: 0,
                bobPhase: Math.random() * Math.PI * 2,
                vyVel: 0, onGround: false, inWater: false,
                gravity: 0.15,
                jumpCooldown: 0, stepCooldown: 0, stepUpMax: 7,
                unstickTimer: 0, stuckTimer: 0,
                wanderDir: Math.random() < 0.5 ? -1 : 1,
                wanderTimer: 80 + (Math.random() * 140 | 0),
                moving: false, height: 22
            });
        } else if (type === 'boykisser') {
            npcs.push({
                type: 'boykisser', name: 'Boykisser Soldat',
                gx: sx, gy: sy,
                hp: 120, maxHp: 120,
                facing: 1, moveDir: 0, state: 'idle',
                attackCooldown: 0, attackTimer: 0, hitFlash: 0,
                speed: 0.25, runSpeed: 0.5, isRunning: false,
                dead: false,
                bobPhase: Math.random() * Math.PI * 2,
                vyVel: 0, onGround: false, inWater: false,
                gravity: 0.15,
                jumpCooldown: 0, stepCooldown: 0, stepUpMax: 6,
                unstickTimer: 0, stuckTimer: 0,
                ammo: 270, maxAmmo: 270,
                burstRemaining: 30, burstCooldown: 0, reloadTimer: 0,
                ammoBoxCooldown: 0,
                aiming: false,
                meowTimer: 200 + (Math.random() * 400 | 0),
                meowHurtCooldown: 0,
                wanderDir: Math.random() < 0.5 ? -1 : 1,
                wanderTimer: 60 + (Math.random() * 120 | 0),
                meleeCooldown: 0, meleeDamage: 10,
                moving: false, height: 16
            });
        } else if (type === 'proletar') {
            npcs.push({
                type: 'proletar', name: 'Boykisser Proletar',
                gx: sx, gy: sy,
                hp: 100, maxHp: 100,
                facing: 1, moveDir: 0, state: 'idle',
                hitFlash: 0,
                speed: 0.25, runSpeed: 0.45, isRunning: false,
                dead: false,
                bobPhase: Math.random() * Math.PI * 2,
                vyVel: 0, onGround: false, inWater: false,
                gravity: 0.15,
                jumpCooldown: 0, stepCooldown: 0, stepUpMax: 6,
                unstickTimer: 0, stuckTimer: 0,
                wanderDir: Math.random() < 0.5 ? -1 : 1,
                wanderTimer: 60 + (Math.random() * 120 | 0),
                moving: false, height: 16,
                inFactory: null,
                working: false,
                workTimer: 0,
                buildingFactory: null,   // fabrica pe care o construiește (stă lângă ea)
                pauseTimer: 0,            // pauză proletar
                pauseCheck: 420 * 60,     // 7 minute la 60fps
                pauseActive: false
            });
        }
    }

    // ========== AMMO BOX ==========
    // un singur obiect într-un loc
    let loading = false;
    const MAX_DIST_PRODUS = 100; // cât de departe de fabrică poate apărea un obiect
    function isFree(x, y, w, h, skip) {
        if (loading) return true;
        return ![[ammoBoxes, 6, 6], [baricades, 16, BAR_H], [doors, 16, DOOR_H], [factories, 24, 24]].some(([list, ow, oh]) =>
            list.some(o => o !== skip && !o.dead && Math.abs(o.gx - x) < (w + ow) / 2 && o.gy > y - h && y > o.gy - oh));
    }

    function spawnAmmoBox(gx, gy) {
        let sx = Math.floor(gx);
        let sy = Math.floor(gy);
        let tries = 0;
        while (isSolidCell(sx, sy) && sy > 0 && tries < 200) { sy--; tries++; }
        while (sy < GRID_HEIGHT - 1 && !isSolidCell(sx, sy + 1)) sy++;
        if (!isFree(sx, sy, 6, 6)) return false;
        ammoBoxes.push({ gx: sx, gy: sy, remaining: 5, bobPhase: Math.random() * Math.PI * 2, dead: false });
        return true;
    }

    // ========== BARICADĂ ==========
    function spawnBarricade(gx, gy, dir) {
        let sx = Math.floor(gx);
        let sy = Math.floor(gy);
        let tries = 0;
        while (isSolidCell(sx, sy) && sy > 0 && tries < 200) { sy--; tries++; }
        while (sy < GRID_HEIGHT - 1 && !isSolidCell(sx, sy + 1)) sy++;
        if (!isFree(sx, sy, 16, BAR_H)) return false;
        const d = dir === 'left' || dir === 'right' ? dir : (Math.random() < 0.5 ? 'left' : 'right');
        baricades.push({ gx: sx, gy: sy, dir: d, dead: false });
        return true;
    }

    // ========== FABRICĂ ==========
    // builtByPlayer: true = construită de jucător (10s/stagiu, fără proletari)
    function spawnFactory(gx, gy, builtByPlayer = false) {
        let sx = Math.floor(gx);
        let sy = Math.floor(gy);
        let tries = 0;
        while (isSolidCell(sx, sy) && sy > 0 && tries < 200) { sy--; tries++; }
        while (sy < GRID_HEIGHT - 1 && !isSolidCell(sx, sy + 1)) sy++;
        if (!isFree(sx, sy, 24, 24)) return false;
        factories.push({
            gx: sx, gy: sy,
            stage: 0,
            stageTimer: 0,
            stageDuration: builtByPlayer ? 10 * 60 : 60 * 60, // 10s dacă e construită de tine, altfel 60s
            builtByPlayer: builtByPlayer,
            proletari: [],       // npc-uri care lucrează la ea
            dead: false,
            // Dacă e construită de jucător, avansează singură
            needsProletari: !builtByPlayer
        });
        return true;
    }

    // ========== UȘĂ ==========
    function spawnDoor(gx, gy) {
        let sx = Math.floor(gx);
        let sy = Math.floor(gy);
        let tries = 0;
        while (isSolidCell(sx, sy) && sy > 0 && tries < 200) { sy--; tries++; }
        while (sy < GRID_HEIGHT - 1 && !isSolidCell(sx, sy + 1)) sy++;
        if (!isFree(sx, sy, 16, DOOR_H)) return false;
        doors.push({ gx: sx, gy: sy, open: false, openTimer: 0, dead: false });
        return true;
    }

    // ========== UNSTICK ==========
    function unstickNpcFromSolid(npc) {
        if (!isSolidCell(npc.gx, npc.gy) && !isSolidCell(npc.gx, npc.gy - 1)) return false;
        let newY = npc.gy;
        let found = false;
        for (let i = 0; i < 64; i++) {
            newY -= 1;
            if (newY < 1) break;
            if (!isSolidCell(npc.gx, newY) && !isSolidCell(npc.gx, newY - 1)) { found = true; break; }
        }
        if (found) { npc.gy = newY; npc.vyVel = 0; npc.unstickTimer = 2; return true; }
        for (let dist = 1; dist <= 16; dist++) {
            for (const dir of [-1, 1]) {
                const nx = npc.gx + dir * dist;
                if (nx < 0 || nx >= GRID_WIDTH) continue;
                if (!isSolidCell(nx, npc.gy) && !isSolidCell(nx, npc.gy - 1)) {
                    npc.gx = nx; npc.vyVel = 0; npc.unstickTimer = 2; return true;
                }
            }
        }
        return false;
    }

    function tryStepUp(npc, dir) {
        const maxUp = npc.stepUpMax;
        const checkX = npc.gx + dir;
        if (!isSolidCell(checkX, npc.gy) && !isSolidCell(checkX, npc.gy - 1)) return 0;
        for (let up = 1; up <= maxUp; up++) {
            const testY = npc.gy - up;
            if (testY < 1) return null;
            if (!isSolidCell(checkX, testY) && !isSolidCell(checkX, testY - 1)) {
                let hasFloor = false;
                for (let d = 1; d <= 3; d++) {
                    if (isSolidCell(checkX, testY + d)) { hasFloor = true; break; }
                }
                if (hasFloor) return up;
            }
        }
        return null;
    }

    function canJumpOver(npc, dir) {
        for (let h = 1; h <= 4; h++) {
            if (isSolidCell(npc.gx, npc.gy - h)) return false;
        }
        for (let dist = 1; dist <= 3; dist++) {
            const checkX = npc.gx + dir * dist;
            if (!isSolidCell(checkX, npc.gy - 1) && !isSolidCell(checkX, npc.gy - 2)) return true;
        }
        return false;
    }

    // ========== TARGET LOGIC ==========
    // Boykisser + Proletar = aliați (nu se atacă între ei)
    function allies(a, b) {
        const hg = t => t === 'hetes' || t === 'hg';
        return hg(a.type) && hg(b.type);
    }

    function findTarget(npc) {
        const enemiesOf = {
            hetes: ['boss', 'boykisser', 'proletar'],
            boss: ['hetes', 'hg', 'boykisser', 'proletar'],
            boykisser: ['hetes', 'hg', 'boss'],
            hg: ['boss', 'boykisser', 'proletar', 'burghez'],
            proletar: []  // Proletarul nu are inamici (nu atacă)
        };
        const preferTypes = enemiesOf[npc.type] || [];
        if (preferTypes.length === 0) return { target: null, dist: Infinity };

        let best = null, bestDist = Infinity;
        for (const other of npcs) {
            if (other.dead || !preferTypes.includes(other.type)) continue;
            const d = Math.hypot(other.gx - npc.gx, other.gy - npc.gy);
            if (d < bestDist && canSee(npc, other)) { bestDist = d; best = other; }
        }
        if (best) { npc.memory = { gx: best.gx, gy: best.gy, height: 16, ttl: 300 }; return { target: best, dist: bestDist }; }
        // ascuns după o baricadă: înaintează până trece de ea
        for (const o of npcs) {
            if (o.dead || !preferTypes.includes(o.type) || Math.abs(o.gx - npc.gx) > 90 || Math.abs(o.gy - npc.gy) > 8) continue;
            if (baricades.some(b => (b.gx - npc.gx) * (b.gx - o.gx) < 0 && Math.abs(b.gy - npc.gy) < 8)) {
                npc.memory = { gx: o.gx, gy: o.gy, height: 16, ttl: 300 };
                return { target: npc.memory, dist: Infinity };
            }
        }
        // nu îl vede: merge unde l-a văzut ultima dată
        if (npc.memory && --npc.memory.ttl > 0 && Math.abs(npc.memory.gx - npc.gx) > 4) return { target: npc.memory, dist: Infinity };
        npc.memory = null;
        return { target: null, dist: Infinity };
    }

    function walkTo(npc, x, canWalk) {
        const dx = x - npc.gx;
        if (Math.abs(dx) <= 2) return true;
        npc.facing = npc.moveDir = dx > 0 ? 1 : -1;
        npc.isRunning = true;
        if (canWalk) moveNpcHorizontal(npc, npc.facing);
        return false;
    }

    // NPC-ul mută / întoarce o baricadă și stă în spatele ei
    function useBarricade(npc, enemy, canWalk) {
        const s = enemy.gx > npc.gx ? 1 : -1;
        let b = null, best = 30;
        for (const c of baricades) {
            const d = Math.abs(c.gx - npc.gx);
            if (d < best && Math.abs(c.gy - npc.gy) < 8 && !(c.user && c.user !== npc && !c.user.dead)) { best = d; b = c; }
        }
        if (!b) return false;
        if (b.user === npc) {
            const front = b.dir === 'right' ? 1 : -1;
            const d = (enemy.gx - b.gx) * front;
            if (d <= 0 && d > -40) return false;
        }
        b.user = npc;
        const dir = s > 0 ? 'right' : 'left';
        if (b.dir !== dir || (b.gx - npc.gx) * s < 2 || Math.abs(b.gx - npc.gx) > 6) {
            if (walkTo(npc, b.gx, canWalk)) { b.dir = dir;
                const x = Math.max(1, Math.min(GRID_WIDTH - 2, Math.round(npc.gx) + s * 4));
                if (isFree(x, b.gy, 16, BAR_H, b)) b.gx = x;
            }
        }
        npc.facing = s;
        return true;
    }

    // intrare în fabrică: inamicii verifică, soldații apără
    function handleFactory(npc, target, canWalk) {
        const enemy = npc.type === 'hetes' || npc.type === 'boss' || npc.type === 'hg';
        const foes = f => npcs.some(o => !o.dead && o.inFactory === f && (enemy ? o.type === 'proletar' || o.type === 'boykisser' : o.type === 'hg' || o.type === 'hetes' || o.type === 'boss'));
        if (npc.inFactory) {
            const f = npc.inFactory;
            if (foes(f)) { npc.stay = 180; return false; }
            if (f.dead || !factories.includes(f) || --npc.stay <= 0) { npc.inFactory = null; (npc.checked = npc.checked || new Map()).set(f, Date.now()); }
            return true;
        }
        if (target) return false;
        const f = factories.find(f => !f.dead && f.stage >= 4 && Math.abs(f.gx - npc.gx) < 120 &&
            (enemy ? !(npc.checked && Date.now() - (npc.checked.get(f) || 0) < 30000) : foes(f)));
        if (!f) return false;
        if (walkTo(npc, f.gx, canWalk)) { npc.inFactory = f; npc.stay = 180; npc.gx = f.gx + (Math.random() * 6 - 3); }
        return true;
    }

    // ========== UPDATE NPC ==========
    function updateNpcs() {
        if (isPaused) return;

        for (const npc of npcs) {
            if (npc.dead) continue;

            if (npc.hitFlash > 0) npc.hitFlash--;
            npc.bobPhase += 0.08;
            if (npc.jumpCooldown > 0) npc.jumpCooldown--;
            if (npc.stepCooldown > 0) npc.stepCooldown--;
            if (npc.unstickTimer > 0) npc.unstickTimer--;
            if (npc.meleeCooldown > 0) npc.meleeCooldown--;
            if (npc.meowHurtCooldown > 0) npc.meowHurtCooldown--;
            if (npc.ammoBoxCooldown > 0) npc.ammoBoxCooldown--;
            if (npc.burstCooldown > 0) npc.burstCooldown--;
            if (npc.reloadTimer > 0) npc.reloadTimer--;

            if (npc.unstickTimer <= 0) unstickNpcFromSolid(npc);

            // Uși: dacă NPC-ul e lângă o ușă închisă, o deschide
            const doorAtNpc = getDoorAt(npc.gx, npc.gy);
            if (doorAtNpc && !doorAtNpc.open) {
                doorAtNpc.open = true;
                doorAtNpc.openTimer = 120; // rămâne deschisă 2 secunde
            }
            const doorNear = getDoorAt(npc.gx + npc.facing * 2, npc.gy);
            if (doorNear && !doorNear.open) {
                doorNear.open = true;
                doorNear.openTimer = 120;
            }

            while (!npc.inFactory && npc.gy > 2 && isWaterCell(npc.gx, npc.gy)) { npc.gy--; npc.vyVel = 0; }
            npc.inWater = false;
            npc.onGround = isFloor(npc.gx, npc.gy + 1);
            if (!npc.onGround || npc.vyVel < 0) {
                npc.vyVel = Math.min(1, npc.vyVel + npc.gravity);
                const newY = npc.gy + npc.vyVel;
                if (npc.vyVel < 0 || !isFloor(npc.gx, newY + 1)) npc.gy = newY;
                else { npc.gy = Math.floor(npc.gy); while (!isFloor(npc.gx, npc.gy + 1) && npc.gy < GRID_HEIGHT - 1) npc.gy++; npc.vyVel = 0; npc.onGround = true; }
            } else {
                npc.vyVel = 0;
                npc.gy = Math.round(npc.gy);
            }

            // ===== TARGET =====
            const { target, dist: targetDist } = findTarget(npc);

            // ===== MIȘCARE =====
            const canWalk = npc.onGround || npc.inWater;
            npc.moving = false;
            npc.isRunning = false;

            if (npc.type === 'proletar') {
                updateProletar(npc, canWalk);
                continue;
            }

            if (handleFactory(npc, target, canWalk)) continue;

            if ((npc.type === 'boykisser' || npc.type === 'hg') && !npc.guard && target && targetDist < Infinity && !npc.inFactory && npc.ammo > 0 && useBarricade(npc, target, canWalk)) {
                updateBoykisser(npc, target, targetDist);
                continue;
            }

            if (target && canWalk) {
                if ((npc.type === 'boykisser' || npc.type === 'hg') && npc.ammo > 0 && targetDist < Infinity) {
                    const dx = target.gx - npc.gx;
                    const absDx = Math.abs(dx);
                    npc.facing = dx > 0 ? 1 : -1;
                    if (npc.guard && !npc.guard.dead) {
                        // garda se mișcă în updateNpcs (jos), aici doar țintește
                    } else if (absDx < 25) {
                        npc.moveDir = dx > 0 ? -1 : 1;
                        npc.isRunning = true;
                        moveNpcHorizontal(npc, npc.moveDir);
                    } else if (absDx > 60) {
                        npc.moveDir = dx > 0 ? 1 : -1;
                        npc.isRunning = true;
                        moveNpcHorizontal(npc, npc.moveDir);
                    } else {
                        npc.moveDir = 0;
                    }
                } else if (!npc.cover) {
                    const dx = target.gx - npc.gx;
                    if (Math.abs(dx) > 3) {
                        npc.facing = dx > 0 ? 1 : -1;
                        npc.moveDir = npc.facing;
                        npc.isRunning = true;
                        moveNpcHorizontal(npc, npc.facing);
                    }
                }
            } else if (!target && canWalk) {
                if (npc.wanderTimer === undefined) {
                    npc.wanderDir = Math.random() < 0.5 ? -1 : 1;
                    npc.wanderTimer = 60 + (Math.random() * 120 | 0);
                }
                npc.wanderTimer--;
                if (npc.wanderTimer <= 0) {
                    npc.wanderDir = Math.random() < 0.5 ? -1 : 1;
                    npc.wanderTimer = 60 + (Math.random() * 120 | 0);
                }
                if (npc.wanderDir) npc.facing = npc.wanderDir;
                npc.moveDir = npc.wanderDir;
                npc.isRunning = false;
                moveNpcHorizontal(npc, npc.wanderDir);
            } else if (target && !canWalk) {
                const dx = target.gx - npc.gx;
                if (Math.abs(dx) > 1) npc.facing = dx > 0 ? 1 : -1;
            }

            if (npc.type === 'boykisser' || npc.type === 'hg') updateBoykisser(npc, target, targetDist);
            if (npc.type === 'hetes') updateHetes(npc, target, targetDist);
            if (npc.type === 'boss') updateBoss(npc, target, targetDist);
        }

        npcs = npcs.filter(n => !n.dead);
        ammoBoxes = ammoBoxes.filter(b => !b.dead);
        baricades = baricades.filter(b => !b.dead);
        factories = factories.filter(f => !f.dead);
        doors = doors.filter(d => !d.dead);
    }

    // ========== PROLETAR LOGIC ==========
    function updateProletar(npc, canWalk) {
        // Pauză la 7 minute
        if (!npc.pauseActive) {
            npc.pauseCheck--;
            if (npc.pauseCheck <= 0) {
                npc.pauseActive = true;
                npc.pauseTimer = 10 * 60; // 10 secunde pauză
                npc.pauseCheck = 420 * 60; // reset la 7 minute
            }
        } else {
            npc.pauseTimer--;
            if (npc.pauseTimer <= 0) {
                npc.pauseActive = false;
            }
            // În pauză — nu lucrează, doar stă
            npc.working = false;
            return;
        }

        // inamic în fabrică: atacă imediat cu ciocanul
        if (npc.inFactory) {
            const foe = npcs.find(o => !o.dead && o.inFactory === npc.inFactory && (o.type === 'hetes' || o.type === 'hg' || o.type === 'boss'));
            if (foe) {
                npc.working = true;
                walkTo(npc, foe.gx, canWalk);
                npc.facing = foe.gx > npc.gx ? 1 : -1;
                if (Math.abs(foe.gx - npc.gx) < 4 && !(npc.meleeCooldown > 0)) {
                    foe.hp -= 8; foe.hitFlash = 8; npc.meleeCooldown = 30;
                    if (foe.hp <= 0) foe.dead = true;
                }
                return;
            }
        } else {
            const foe = npcs.find(o => !o.dead && (o.type === 'hetes' || o.type === 'hg' || o.type === 'boss') && Math.abs(o.gx - npc.gx) < 60 && canSee(npc, o));
            if (foe && useBarricade(npc, foe, canWalk)) { npc.working = false; return; }
        }

        // lucru la distanță de fabrică: 10 secunde cu ciocanul
        if (npc.job) {
            const j = npc.job;
            j.travel++;
            npc.working = false;
            if (j.work === 0 && j.travel < 1800 && !walkTo(npc, j.x, canWalk)) return;
            npc.working = true;
            if (++j.work >= 600) {
                const ammo = Math.random() < 0.5;
                for (const off of [4, -4, 18, -18, 32, -32]) {
                    const x = Math.max(3, Math.min(GRID_WIDTH - 4, npc.gx + off));
                    if (ammo ? spawnAmmoBox(x, npc.gy) : spawnBarricade(x, npc.gy, Math.random() < 0.5 ? 'left' : 'right')) break;
                }
                npc.job = null;
            }
            return;
        }

        // Dacă construiește o fabrică — stă lângă ea
        if (npc.buildingFactory) {
            const f = npc.buildingFactory;
            if (f.dead || !factories.includes(f)) {
                npc.buildingFactory = null;
                npc.working = false;
                return;
            }
            if (f.stage >= 4) { // gata: intră
                if (walkTo(npc, f.gx, canWalk)) { npc.buildingFactory = null; npc.inFactory = f; }
                return;
            }
            // Stă lângă fabrică (la 2-3 celule distanță)
            const dx = f.gx - npc.gx;
            if (Math.abs(dx) > 3) {
                npc.facing = dx > 0 ? 1 : -1;
                npc.moveDir = npc.facing;
                npc.isRunning = true;
                if (canWalk) moveNpcHorizontal(npc, npc.facing);
            } else {
                npc.working = true;
                // Avansează construcția
                if (f.stage < 4) {
                    f.stageTimer++;
                    if (f.stageTimer >= f.stageDuration) {
                        f.stageTimer = 0;
                        f.stage++;
                    }
                }
            }
            return;
        }

        // Dacă e în fabrică
        if (npc.inFactory) {
            const f = npc.inFactory;
            if (f.dead || !factories.includes(f)) {
                npc.inFactory = null;
                npc.working = false;
                return;
            }
            if (f.stage < 4) {
                // Construcție — iese afară și ajută
                npc.inFactory = null;
                npc.buildingFactory = f;
                return;
            }
            npc.working = true;
            npc.workTimer++;
            if (npc.workTimer >= 30 * 60) {
                npc.workTimer = 0;
                const near = npcs.filter(o => o !== npc && !o.dead && !o.inFactory && (o.type === 'boykisser' || o.type === 'proletar') && Math.abs(o.gx - f.gx) <= MAX_DIST_PRODUS);
                const x = near.length ? near[Math.random() * near.length | 0].gx + (Math.random() * 16 - 8)
                    : f.gx + (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 20);
                npc.job = { x: Math.max(3, Math.min(GRID_WIDTH - 4, x)), work: 0, travel: 0 };
                npc.inFactory = null;
            }
            return;
        }

        // Caută fabrică
        for (const f of factories) f.proletari = f.proletari.filter(p => !p.dead);
        let nearestFactory = null;
        let nearestDist = Infinity;
        for (const f of factories) {
            if (f.dead) continue;
            const d = Math.sqrt((f.gx - npc.gx) ** 2 + (f.gy - npc.gy) ** 2);
            if (d < nearestDist) { nearestDist = d; nearestFactory = f; }
        }

        if (nearestFactory && nearestDist < 30) {
            const dx = nearestFactory.gx - npc.gx;
            if (nearestFactory.stage < 4) {
                // Fabrică în construcție — se duce lângă ea
                if (Math.abs(dx) > 3) {
                    npc.facing = dx > 0 ? 1 : -1;
                    npc.moveDir = npc.facing;
                    npc.isRunning = true;
                    if (canWalk) moveNpcHorizontal(npc, npc.facing);
                } else {
                    // E lângă fabrică — construiește
                    if (!nearestFactory.proletari.includes(npc)) {
                        nearestFactory.proletari.push(npc);
                    }
                    npc.buildingFactory = nearestFactory;
                    npc.working = true;
                }
            } else {
                // Fabrică gata — intră
                if (Math.abs(dx) > 2) {
                    npc.facing = dx > 0 ? 1 : -1;
                    npc.moveDir = npc.facing;
                    npc.isRunning = true;
                    if (canWalk) moveNpcHorizontal(npc, npc.facing);
                } else if (nearestDist < 3 && (nearestFactory.proletari.includes(npc) || nearestFactory.proletari.length < 8)) {
                    if (!nearestFactory.proletari.includes(npc)) nearestFactory.proletari.push(npc);
                    npc.inFactory = nearestFactory;
                    npc.working = true;
                }
            }
            return;
        }

        // Wander
        if (canWalk) {
            if (npc.wanderTimer === undefined) {
                npc.wanderDir = Math.random() < 0.5 ? -1 : 1;
                npc.wanderTimer = 60 + (Math.random() * 120 | 0);
            }
            npc.wanderTimer--;
            if (npc.wanderTimer <= 0) {
                npc.wanderDir = Math.random() < 0.5 ? -1 : 1;
                npc.wanderTimer = 60 + (Math.random() * 120 | 0);
            }
            npc.facing = npc.wanderDir;
            npc.moveDir = npc.wanderDir;
            npc.isRunning = false;
            moveNpcHorizontal(npc, npc.wanderDir);
        }
    }

    function produceFromFactory(factory) {
        if (factory.stage < 4) return;
        if (factory.proletari.length === 0) return;
        const roll = Math.random();
        const offsetX = (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 5);
        if (roll < 0.5) {
            spawnAmmoBox(factory.gx + offsetX, factory.gy - 2);
        } else {
            spawnBarricade(factory.gx + offsetX, factory.gy - 2, Math.random() < 0.5 ? 'left' : 'right');
        }
    }

    // ========== MIȘCARE ORIZONTALĂ ==========
    function moveNpcHorizontal(npc, dir) {
        let speed = npc.isRunning ? npc.runSpeed : npc.speed;
        const stepX = dir * speed;
        const newX = npc.gx + stepX;

        const bodyFree = !isSolidCell(newX, npc.gy - 1) && !isDoorBlocking(newX, npc.gy - 1);
        const footFree = !isSolidCell(newX, npc.gy) && !isDoorBlocking(newX, npc.gy);

        if (bodyFree && footFree) {
            npc.gx = newX;
            npc.moving = true;

            if (!isFloor(newX, npc.gy + 1)) {
                let drop = 0;
                for (let d = 1; d <= npc.stepUpMax; d++) {
                    if (isFloor(newX, npc.gy + 1 + d)) { drop = d; break; }
                }
                if (drop > 0) npc.gy += drop;
            }
            npc.stuckTimer = 0;
        } else {
            if (!npc.inWater) {
                const up = tryStepUp(npc, dir);
                if (up !== null && up > 0) {
                    npc.gx = newX;
                    npc.gy -= up;
                    npc.vyVel = 0;
                    npc.stuckTimer = 0;
                    npc.moving = true;
                } else {
                    npc.stuckTimer = (npc.stuckTimer || 0) + 1;
                    if (npc.jumpCooldown <= 0 && npc.onGround) {
                        if (canJumpOver(npc, dir)) {
                            npc.vyVel = -0.85;
                            npc.jumpCooldown = 45;
                            npc.gx += dir * 1.2;
                        } else if (npc.stuckTimer > 30) {
                            npc.vyVel = -1.0;
                            npc.jumpCooldown = 60;
                            npc.stuckTimer = 0;
                            npc.gx += dir * 1.5;
                        }
                    }
                }
            } else if (npc.stuckTimer > 40) {
                npc.gx += dir * 0.3;
                npc.stuckTimer = 0;
            }
        }
    }

    // ========== BOYKISSER LOGIC ==========
    function updateBoykisser(npc, target, targetDist) {
        npc.meowTimer--;
        if (npc.meowTimer <= 0 && !target) {
            if (npc.type === 'boykisser') playSound(sndMeow2);
            npc.meowTimer = 400 + (Math.random() * 600 | 0);
        } else if (npc.meowTimer <= 0) {
            npc.meowTimer = 600 + (Math.random() * 600 | 0);
        }

        if (target) npc.aiming = true;
        else { npc.aiming = false; return; }

        // AMMO
        if (npc.ammo <= 0 && npc.burstRemaining <= 0 && !npc.cover) {
            let nearestBox = null;
            let nearestDist = Infinity;
            for (const box of ammoBoxes) {
                if (box.dead || box.remaining <= 0) continue;
                const d = Math.sqrt((box.gx - npc.gx) ** 2 + (box.gy - npc.gy) ** 2);
                if (d < nearestDist) { nearestDist = d; nearestBox = box; }
            }
            if (nearestBox && nearestDist < 8 && npc.ammoBoxCooldown <= 0) {
                npc.ammo = npc.maxAmmo;
                npc.burstRemaining = npc.clip || npc.maxAmmo;
                nearestBox.remaining--;
                npc.ammoBoxCooldown = 90;
                if (nearestBox.remaining <= 0) nearestBox.dead = true;
                return;
            } else if (nearestBox && nearestDist >= 8) {
                const dx = nearestBox.gx - npc.gx;
                if (Math.abs(dx) > 1) {
                    npc.facing = dx > 0 ? 1 : -1;
                    npc.moveDir = npc.facing;
                    npc.isRunning = true;
                    if (npc.onGround || npc.inWater) moveNpcHorizontal(npc, npc.facing);
                }
                return;
            }
        }

        if (npc.reloadTimer > 0) return;
        if (npc.burstRemaining <= 0) {
            if (npc.ammo > 0) {
                npc.reloadTimer = 180;
                npc.burstRemaining = Math.min(npc.clip || 30, npc.ammo);
            }
            return;
        }

        const hasLos = hasLineOfSight(npc.gx, eyeY(npc), target.gx, eyeY(target));

        if (npc.ammo > 0 && hasLos && targetDist < 90) {
            if (npc.burstCooldown <= 0) {
                const ddx = target.gx - npc.gx;
                const ddy = eyeY(target) - eyeY(npc);
                const len = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
                projectiles.push({
                    x: npc.gx, y: eyeY(npc),
                    vx: (ddx / len) * 2.2, vy: (ddy / len) * 2.2,
                    life: 60, owner: npc, damage: 12, color: '#f39c12'
                });
                npc.ammo--;
                npc.burstRemaining--;
                npc.burstCooldown = 12;
                playSoundOverlap(sndGun);
                if (npc.burstRemaining <= 0) npc.reloadTimer = 180;
            }
        } else if (npc.ammo <= 0 && targetDist < 4 && canSee(npc, target) && npc.meleeCooldown <= 0) {
            target.hp -= npc.meleeDamage;
            target.hitFlash = 8;
            onNpcDamaged(target);
            if (target.hp <= 0) target.dead = true;
            npc.meleeCooldown = 40;
        }
    }

    // ========== HETES GYDUS LOGIC ==========
    function updateHetes(npc, target, targetDist) {
        if (npc.attackCooldown > 0) npc.attackCooldown--;

        if (npc.state === 'attack') {
            npc.attackTimer--;
            if (npc.laserEyes) {
                npc.laserDuration--;
                const stillHasLos = target && !target.dead && hasLineOfSight(npc.gx, eyeY(npc), target.gx, eyeY(target));
                if (npc.laserDuration <= 0 || !stillHasLos) {
                    npc.laserEyes = false;
                    npc.state = 'idle';
                    npc.attackCooldown = 90;
                } else {
                    npc.laserTargetX = target.gx;
                    npc.laserTargetY = eyeY(target);
                    applyLaserDamageNpcOnly(npc.gx, eyeY(npc), npc.laserTargetX, npc.laserTargetY, npc);
                }
            }
        } else if (npc.attackCooldown <= 0 && target && targetDist < 60) {
            if (hasLineOfSight(npc.gx, eyeY(npc), target.gx, eyeY(target))) {
                npc.state = 'attack';
                npc.laserEyes = true;
                npc.laserDuration = 40;
                npc.laserTargetX = target.gx;
                npc.laserTargetY = eyeY(target);
                npc.attackTimer = 40;
                if (['boykisser', 'proletar', 'burghez'].includes(target.type)) {
                    playSound(sndGydusBark);
                } else {
                    playSound(sndLaserEyes);
                }
                laserBeams.push({
                    fromX: npc.gx, fromY: eyeY(npc),
                    toX: target.gx, toY: eyeY(target),
                    age: 0, maxAge: 40,
                    owner: npc, width: 2, color: '#ff0000'
                });
            }
        }

        if (target && targetDist < 4 && canSee(npc, target) && npc.meleeCooldown <= 0) {
            target.hp -= npc.meleeDamage;
            target.hitFlash = 8;
            onNpcDamaged(target);
            if (target.hp <= 0) target.dead = true;
            npc.meleeCooldown = 40;
        }
    }

    // ========== BOSSU VERDE LOGIC ==========
    function updateBoss(npc, target, targetDist) {
        npc.bossModeTimer--;
        if (npc.bossModeTimer <= 0) {
            npc.bossMode = npc.bossMode === 'rocket' ? 'sword' : 'rocket';
            npc.bossModeTimer = 120;
        }
        if (npc.attackCooldown > 0) npc.attackCooldown--;
        if (npc.swordCooldown > 0) npc.swordCooldown--;

        if (npc.swordSwing > 0) {
            npc.swordSwing--;
            const swingX = npc.gx + npc.facing * 2;
            const swingY = npc.gy - 0.5;
            for (const other of npcs) {
                if (other === npc || other.dead) continue;
                if (other.type === npc.type || allies(npc, other)) continue;
                const d = Math.sqrt((other.gx - swingX) ** 2 + ((other.gy - 0.5) - swingY) ** 2);
                if (d < 8 && canSee(npc, other)) {
                    if (npc.swordSwing === 10) {
                        other.hp -= 40;
                        other.hitFlash = 8;
                        onNpcDamaged(other);
                        if (other.hp <= 0) other.dead = true;
                    }
                }
            }
        }

        if (npc.bossMode === 'rocket' && npc.attackCooldown <= 0 && target && targetDist < 120) {
            if (hasLineOfSight(npc.gx, eyeY(npc), target.gx, eyeY(target))) {
                const dx = target.gx - npc.gx;
                const dy = eyeY(target) - eyeY(npc);
                const len = Math.sqrt(dx * dx + dy * dy) || 1;
                projectiles.push({
                    x: npc.gx, y: eyeY(npc),
                    vx: (dx / len) * 1.2, vy: (dy / len) * 1.2,
                    life: 120, owner: npc, damage: 25, color: '#ff6b00'
                });
                npc.attackCooldown = 80;
            }
        } else if (npc.bossMode === 'sword' && npc.swordCooldown <= 0 && target && targetDist < 12) {
            npc.swordSwing = 20;
            npc.swordCooldown = 100;
        }
    }

    function applyLaserDamageNpcOnly(x0, y0, x1, y1, owner) {
        const dx = x1 - x0;
        const dy = y1 - y0;
        const steps = Math.max(Math.abs(dx), Math.abs(dy)) | 0;
        if (steps === 0) return;

        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const x = Math.floor(x0 + dx * t);
            const y = Math.floor(y0 + dy * t);
            if (x < 0 || x >= GRID_WIDTH || y < 0 || y >= GRID_HEIGHT) continue;
            if (blocksShot(x, y, dx)) return;
            const cid = grid[y][x].id;
            if (cid !== 0) {
                const mat = BY_ID[cid];
                if (mat && (mat.type === 'solid_fixed' || mat.type === 'sand' || mat.type === 'indestructible')) break;
            }
            for (const other of npcs) {
                if (other === null || other.dead) continue;
                if (other === owner) continue;
                if (other.type === owner.type || allies(owner, other) || (owner.type === 'boykisser' && other.type === 'proletar') || !samePlace(owner, other)) continue;
                const d = bodyDist(other, x, y);
                if (d < 2) {
                    if (other.hp > 0 && Math.random() < 0.15) {
                        other.hp -= 4;
                        other.hitFlash = 4;
                        onNpcDamaged(other);
                        if (other.hp <= 0) other.dead = true;
                    }
                }
            }
        }
    }

    // ========== PROIECTILE ==========
    function updateProjectiles() {
        if (isPaused) return;
        for (const p of projectiles) {
            p.life--;
            for (let step = 0; step < 4 && p.life > 0; step++) {
            p.x += p.vx / 4;
            p.y += p.vy / 4;
            const ix = Math.floor(p.x), iy = Math.floor(p.y);
            if (ix < 0 || ix >= GRID_WIDTH || iy < 0 || iy >= GRID_HEIGHT) { p.life = 0; continue; }
            if (blocksShot(ix, iy, p.vx)) { p.life = 0; continue; }
            const cell = grid[iy][ix];
            if (cell.id !== 0 && cell.id !== MATERIALS.APA.id && cell.id !== MATERIALS.ABUR.id && cell.id !== MATERIALS.PLOAIE.id) {
                if (cell.id === MATERIALS.STALINIUM.id) { p.life = 0; continue; }
                if (p.color === '#f39c12') { p.life = 0; continue; }
                triggerExplosion(ix, iy, 8, true, { x: p.x - p.vx, y: p.y - p.vy, inFactory: p.owner && p.owner.inFactory });
                p.life = 0;
                continue;
            }
            for (const npc of npcs) {
                if (npc.dead) continue;
                if (p.owner === npc) continue;
                if (p.owner && (npc.type === p.owner.type || allies(p.owner, npc) || p.owner.employer === npc || (p.owner.type === 'boykisser' && npc.type === 'proletar') || !samePlace(p.owner, npc))) continue;
                const d = bodyDist(npc, p.x, p.y);
                if (d < 3) {
                    if (p.damage) {
                        npc.hp -= p.damage;
                        npc.hitFlash = 8;
                        onNpcDamaged(npc);
                        if (npc.hp <= 0) npc.dead = true;
                    } else {
                        triggerExplosion(ix, iy, 8, true, { x: p.x - p.vx, y: p.y - p.vy, inFactory: p.owner && p.owner.inFactory });
                    }
                    p.life = 0;
                    break;
                }
            }
            }
        }
        projectiles = projectiles.filter(p => p.life > 0);
    }

    // ========== UPDATE EFECTE ==========
    function updateEffects() {
        if (isPaused) return;
        for (const e of explosions) e.age++;
        explosions = explosions.filter(e => e.age < e.maxAge);
        for (const p of particles) {
            p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.vx *= 0.97; p.life--;
        }
        particles = particles.filter(p => p.life > 0);
        for (const b of laserBeams) b.age++;
        laserBeams = laserBeams.filter(b => b.age < b.maxAge);
        for (const box of ammoBoxes) box.bobPhase += 0.1;

        // obiectele și simbolurile urcă doar după ce materialul s-a așezat; fără sprijin, coboară
        const loose = [MATERIALS.PAMANT, MATERIALS.NISIP, MATERIALS.IARBA, MATERIALS.FLOARE, MATERIALS.CARTOF].map(m => m.id);
        const falling = o => {
            const ox = Math.floor(o.gx), oy = Math.floor(o.gy);
            for (let y = Math.max(0, oy - 60); y <= oy && y < GRID_HEIGHT - 1; y++)
                for (let x = Math.max(0, ox - 2); x <= ox + 2 && x < GRID_WIDTH; x++)
                    if (loose.includes(grid[y][x].id) && [x - 1, x, x + 1].some(n => grid[y + 1][n] && grid[y + 1][n].id === 0)) return true;
            return false;
        };
        const touches = (o, y) => [-2, 0, 2].some(k => isSolidCell(o.gx + k, y));
        for (const list of [factories, doors, baricades, ammoBoxes, marks]) {
            for (const o of list) {
                if (isMouseDown || falling(o)) continue;
                while (o.gy > 2 && touches(o, o.gy)) o.gy--;
                while (o.gy < GRID_HEIGHT - 1 && !touches(o, o.gy + 1)) o.gy++;
            }
        }

        // Fabrici
        for (const f of factories) {
            if (f.dead) continue;
            if (f.stage < 4) {
                // Dacă e construită de jucător → avansează singură
                if (f.builtByPlayer) {
                    f.stageTimer++;
                    if (f.stageTimer >= f.stageDuration) {
                        f.stageTimer = 0;
                        f.stage++;
                    }
                }
                // Dacă e construită de proletari → avansează doar dacă are proletari
                // (proletarii avansează în updateProletar când buildingFactory)
            }
        }

        // Uși: dacă openTimer > 0, decrementează și închide la 0
        for (const d of doors) {
            if (d.open && d.openTimer > 0) {
                d.openTimer--;
                if (d.openTimer <= 0) d.open = false;
            }
        }
    }

    // ========== FIZICA ==========
    function updatePhysics() {
        if (isPaused) return;
        for (let y = 0; y < GRID_HEIGHT; y++) {
            for (let x = 0; x < GRID_WIDTH; x++) {
                const c = grid[y][x];
                nextGrid[y][x] = { id: c.id, life: c.life, color: c.color };
            }
        }

        for (let y = GRID_HEIGHT - 1; y >= 0; y--) {
            for (let x = 0; x < GRID_WIDTH; x++) {
                let cell = grid[y][x];
                if (cell.id === 0) continue;

                if (cell.id === MATERIALS.PAMANT.id || cell.id === MATERIALS.NISIP.id ||
                    cell.id === MATERIALS.IARBA.id || cell.id === MATERIALS.FLOARE.id ||
                    cell.id === MATERIALS.CARTOF.id) {
                    if (y + 1 < GRID_HEIGHT) {
                        if (grid[y + 1][x].id === 0) {
                            nextGrid[y + 1][x] = { id: cell.id, life: cell.life, color: cell.color };
                            nextGrid[y][x] = EMPTY_CELL();
                        } else if (grid[y + 1][x].id === MATERIALS.APA.id ||
                                   grid[y + 1][x].id === MATERIALS.ULEI.id ||
                                   grid[y + 1][x].id === MATERIALS.VODKA.id) {
                            let liquidCell = grid[y + 1][x];
                            nextGrid[y + 1][x] = { id: cell.id, life: cell.life, color: cell.color };
                            nextGrid[y][x] = { id: liquidCell.id, life: liquidCell.life, color: liquidCell.color };
                        } else {
                            let dir = Math.random() < 0.5 ? -1 : 1;
                            if (x + dir >= 0 && x + dir < GRID_WIDTH && grid[y + 1][x + dir].id === 0) {
                                nextGrid[y + 1][x + dir] = { id: cell.id, life: cell.life, color: cell.color };
                                nextGrid[y][x] = EMPTY_CELL();
                            } else if (x - dir >= 0 && x - dir < GRID_WIDTH && grid[y + 1][x - dir].id === 0) {
                                nextGrid[y + 1][x - dir] = { id: cell.id, life: cell.life, color: cell.color };
                                nextGrid[y][x] = EMPTY_CELL();
                            }
                        }
                    }
                } else if (cell.id === MATERIALS.APA.id || cell.id === MATERIALS.ULEI.id || cell.id === MATERIALS.VODKA.id) {
                    if (y + 1 < GRID_HEIGHT && nextGrid[y + 1][x].id === 0) {
                        nextGrid[y + 1][x] = { id: cell.id, life: cell.life, color: cell.color };
                        nextGrid[y][x] = EMPTY_CELL();
                    } else {
                        let leftFree = (x - 1 >= 0 && nextGrid[y][x - 1].id === 0);
                        let rightFree = (x + 1 < GRID_WIDTH && nextGrid[y][x + 1].id === 0);
                        if (leftFree && rightFree) {
                            let dir = Math.random() < 0.5 ? -1 : 1;
                            nextGrid[y][x + dir] = { id: cell.id, life: cell.life, color: cell.color };
                            nextGrid[y][x] = EMPTY_CELL();
                        } else if (leftFree) {
                            nextGrid[y][x - 1] = { id: cell.id, life: cell.life, color: cell.color };
                            nextGrid[y][x] = EMPTY_CELL();
                        } else if (rightFree) {
                            nextGrid[y][x + 1] = { id: cell.id, life: cell.life, color: cell.color };
                            nextGrid[y][x] = EMPTY_CELL();
                        }
                    }
                } else if (cell.id === MATERIALS.ABUR.id) {
                    let newLife = cell.life - 1;
                    if (newLife <= 0) nextGrid[y][x] = EMPTY_CELL();
                    else if (y - 1 >= 0 && nextGrid[y - 1][x].id === 0) {
                        nextGrid[y - 1][x] = { id: cell.id, life: newLife, color: cell.color };
                        nextGrid[y][x] = EMPTY_CELL();
                    } else nextGrid[y][x].life = newLife;
                } else if (cell.id === MATERIALS.FOC.id) {
                    let newLife = cell.life - 1;
                    if (newLife <= 0) { nextGrid[y][x] = EMPTY_CELL(); continue; }
                    const aboveId = y - 1 >= 0 ? grid[y - 1][x].id : 0;
                    const aboveMat = BY_ID[aboveId];
                    const blockedAbove = aboveMat && aboveId !== 0 && !aboveMat.flammable &&
                        aboveId !== MATERIALS.STALINIUM.id && aboveId !== MATERIALS.FOC.id;
                    if (blockedAbove && Math.random() < 0.3) { nextGrid[y][x] = EMPTY_CELL(); continue; }
                    nextGrid[y][x].life = newLife;
                    const neighbors = [[y + 1, x], [y, x - 1], [y, x + 1]];
                    for (const [ny, nx] of neighbors) {
                        if (ny < 0 || ny >= GRID_HEIGHT || nx < 0 || nx >= GRID_WIDTH) continue;
                        const target = grid[ny][nx];
                        if (target.id === MATERIALS.STALINIUM.id) continue;
                        if (target.id === MATERIALS.APA.id) {
                            if (Math.random() < 0.6) {
                                nextGrid[ny][nx] = { id: MATERIALS.ABUR.id, life: 40, color: null };
                                nextGrid[y][x] = EMPTY_CELL();
                            }
                        } else if (target.id === MATERIALS.PLOAIE.id) {
                            if (Math.random() < 0.5) {
                                nextGrid[ny][nx] = { id: MATERIALS.ABUR.id, life: 25, color: null };
                                nextGrid[y][x] = EMPTY_CELL();
                            }
                        } else {
                            const tMat = BY_ID[target.id];
                            if (tMat && tMat.flammable && Math.random() < 0.25) {
                                if (nextGrid[ny][nx].id !== MATERIALS.FOC.id) {
                                    nextGrid[ny][nx] = { id: MATERIALS.FOC.id, life: 25 + (Math.random() * 20 | 0), color: null };
                                }
                            }
                        }
                    }
                } else if (cell.id === MATERIALS.FURTUNA.id) {
                    let newLife = cell.life - 1;
                    if (newLife <= 0) { nextGrid[y][x] = EMPTY_CELL(); continue; }
                    nextGrid[y][x].life = newLife;
                    const stormYoung = newLife > 1500;
                    if (Math.random() < 0.03) {
                        const dir = Math.random() < 0.5 ? -1 : 1;
                        const nx = x + dir;
                        if (nx >= 0 && nx < GRID_WIDTH && nextGrid[y][nx].id === 0) {
                            nextGrid[y][nx] = { id: MATERIALS.FURTUNA.id, life: newLife, color: null };
                            nextGrid[y][x] = EMPTY_CELL();
                            continue;
                        }
                    }
                    if (stormYoung && y + 1 < GRID_HEIGHT && Math.random() < 0.12) {
                        if (nextGrid[y + 1][x].id === 0) {
                            nextGrid[y + 1][x] = { id: MATERIALS.PLOAIE.id, life: 60 + (Math.random() * 30 | 0), color: null };
                        }
                    }
                    if (stormYoung && y + 1 < GRID_HEIGHT && Math.random() < 0.06) {
                        const nx = x + (Math.random() < 0.5 ? -1 : 1);
                        if (nx >= 0 && nx < GRID_WIDTH && nextGrid[y + 1][nx].id === 0) {
                            nextGrid[y + 1][nx] = { id: MATERIALS.PLOAIE.id, life: 60 + (Math.random() * 30 | 0), color: null };
                        }
                    }
                    if (stormYoung && Math.random() < 0.01) {
                        for (let ny = y + 1; ny < Math.min(y + 40, GRID_HEIGHT); ny++) {
                            const t = grid[ny][x].id;
                            if (t === MATERIALS.METAL.id) {
                                const metalNeighbors = [[ny - 1, x], [ny + 1, x], [ny, x - 1], [ny, x + 1]];
                                for (const [my, mx] of metalNeighbors) {
                                    if (my >= 0 && my < GRID_HEIGHT && mx >= 0 && mx < GRID_WIDTH) {
                                        const tgt = grid[my][mx];
                                        const tgtMat = BY_ID[tgt.id];
                                        if (tgt.id !== MATERIALS.STALINIUM.id && tgtMat && tgtMat.flammable) {
                                            nextGrid[my][mx] = { id: MATERIALS.FOC.id, life: 35, color: null };
                                        }
                                    }
                                }
                                break;
                            }
                            if (t !== 0 && t !== MATERIALS.APA.id && t !== MATERIALS.PLOAIE.id) break;
                        }
                    }
                } else if (cell.id === MATERIALS.PLOAIE.id) {
                    let newLife = cell.life - 1;
                    if (newLife <= 0) { nextGrid[y][x] = EMPTY_CELL(); continue; }
                    if (y + 1 >= GRID_HEIGHT) { nextGrid[y][x] = EMPTY_CELL(); continue; }
                    const below = grid[y + 1][x];
                    if (below.id === 0) {
                        nextGrid[y + 1][x] = { id: MATERIALS.PLOAIE.id, life: newLife, color: null };
                        nextGrid[y][x] = EMPTY_CELL();
                    } else if (below.id === MATERIALS.APA.id) {
                        nextGrid[y][x] = EMPTY_CELL();
                    } else if (below.id === MATERIALS.FOC.id) {
                        nextGrid[y + 1][x] = { id: MATERIALS.ABUR.id, life: 30, color: null };
                        nextGrid[y][x] = EMPTY_CELL();
                    } else if (below.id === MATERIALS.PLOAIE.id) {
                        if (Math.random() < 0.3) nextGrid[y][x] = EMPTY_CELL();
                        else nextGrid[y][x].life = newLife;
                    } else {
                        if (Math.random() < 0.2) {
                            const dir = Math.random() < 0.5 ? -1 : 1;
                            const nx = x + dir;
                            if (nx >= 0 && nx < GRID_WIDTH && grid[y][nx].id === 0) {
                                nextGrid[y][nx] = { id: MATERIALS.PLOAIE.id, life: 5, color: null };
                            }
                        }
                        nextGrid[y][x] = EMPTY_CELL();
                    }
                }
            }
        }
        let temp = grid;
        grid = nextGrid;
        nextGrid = temp;
    }

    function processToolBeams() {
        if (!isMouseDown) return;
        if (isPaused) return;
        if (currentMaterial.id === MATERIALS.LASER.id) {
            let targetY = Math.min(mouseY, GRID_HEIGHT - 1);
            for (let y = 0; y <= targetY; y++) {
                for (let dx = -brushSize; dx <= brushSize; dx++) {
                    let lx = mouseX + dx;
                    if (lx >= 0 && lx < GRID_WIDTH) {
                        let target = grid[y][lx];
                        if (target.id !== 0 && target.id !== MATERIALS.STALINIUM.id) {
                            grid[y][lx] = EMPTY_CELL();
                            nextGrid[y][lx] = EMPTY_CELL();
                        }
                    }
                }
            }
        } else if (currentMaterial.id === MATERIALS.FULGER.id) {
            let curX = mouseX;
            for (let y = 0; y <= mouseY && y < GRID_HEIGHT; y++) {
                curX += (Math.floor(Math.random() * 3) - 1);
                curX = Math.max(0, Math.min(GRID_WIDTH - 1, curX));
                let targetId = grid[y][curX].id;
                if (targetId !== 0) {
                    if (targetId === MATERIALS.METAL.id) {
                        let metalNeighbors = [[y - 1, curX], [y + 1, curX], [y, curX - 1], [y, curX + 1]];
                        metalNeighbors.forEach(([my, mx]) => {
                            if (my >= 0 && my < GRID_HEIGHT && mx >= 0 && mx < GRID_WIDTH) {
                                const tgt = grid[my][mx];
                                const tgtMat = BY_ID[tgt.id];
                                if (tgt.id !== MATERIALS.STALINIUM.id && tgtMat && tgtMat.flammable) {
                                    nextGrid[my][mx] = { id: MATERIALS.FOC.id, life: 35, color: null };
                                }
                            }
                        });
                    }
                    break;
                }
            }
        }
    }

    // ========== RANDARE ==========
    function drawSandbox() {
        ctx.fillStyle = '#111';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Grid cu offset cameră
        for (let y = 0; y < GRID_HEIGHT; y++) {
            for (let x = cameraX; x < cameraX + VIEW_W; x++) {
                let cell = grid[y][x];
                if (cell.id !== 0) {
                    const mat = BY_ID[cell.id];
                    if (mat) {
                        let color = cell.color || mat.color;
                        if (mat.dynamicColor) color = mat.color;
                        if (mat.id === MATERIALS.FOC.id) color = Math.random() < 0.5 ? "#ff4757" : "#ffa502";
                        if (mat.id === MATERIALS.PLOAIE.id) color = Math.random() < 0.5 ? "#a8d8ea" : "#7fb8d4";
                        if (mat.id === MATERIALS.FURTUNA.id) {
                            const lifeRatio = Math.max(0, Math.min(1, cell.life / 9000));
                            ctx.globalAlpha = 0.35 + 0.65 * lifeRatio;
                        }
                        ctx.fillStyle = color;
                        const sx = (x - cameraX) * PIXEL_SIZE;
                        const sy = (y - cameraY) * PIXEL_SIZE;
                        if (sx >= -PIXEL_SIZE && sx < canvas.width && sy >= -PIXEL_SIZE && sy < canvas.height) {
                            ctx.fillRect(sx, sy, PIXEL_SIZE, PIXEL_SIZE);
                        }
                        ctx.globalAlpha = 1;
                    }
                }
            }
        }

        // Explozii
        for (const e of explosions) {
            const t = e.age / e.maxAge;
            const radius = e.radius * (0.4 + 0.6 * t);
            const alpha = 1 - t;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = '#ff6b00';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc((e.x - cameraX) * PIXEL_SIZE, (e.y - cameraY) * PIXEL_SIZE, radius * PIXEL_SIZE, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#ffea00';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc((e.x - cameraX) * PIXEL_SIZE, (e.y - cameraY) * PIXEL_SIZE, radius * PIXEL_SIZE * 0.6, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#fff';
            ctx.globalAlpha = alpha * 0.8;
            ctx.beginPath();
            ctx.arc((e.x - cameraX) * PIXEL_SIZE, (e.y - cameraY) * PIXEL_SIZE, radius * PIXEL_SIZE * 0.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        for (const p of particles) {
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = p.color;
            ctx.fillRect((p.x - cameraX) * PIXEL_SIZE, (p.y - cameraY) * PIXEL_SIZE, p.size * PIXEL_SIZE * 0.5, p.size * PIXEL_SIZE * 0.5);
        }
        ctx.globalAlpha = 1;

        for (const b of laserBeams) {
            const t = b.age / b.maxAge;
            ctx.save();
            ctx.globalAlpha = 1 - t * 0.5;
            ctx.shadowBlur = 15;
            ctx.shadowColor = b.color;
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = b.width * PIXEL_SIZE * 0.5;
            ctx.beginPath();
            ctx.moveTo((b.fromX - cameraX) * PIXEL_SIZE, (b.fromY - cameraY) * PIXEL_SIZE);
            ctx.lineTo((b.toX - cameraX) * PIXEL_SIZE, (b.toY - cameraY) * PIXEL_SIZE);
            ctx.stroke();
            ctx.strokeStyle = b.color;
            ctx.lineWidth = b.width * PIXEL_SIZE * 0.25;
            ctx.beginPath();
            ctx.moveTo((b.fromX - cameraX) * PIXEL_SIZE, (b.fromY - cameraY) * PIXEL_SIZE);
            ctx.lineTo((b.toX - cameraX) * PIXEL_SIZE, (b.toY - cameraY) * PIXEL_SIZE);
            ctx.stroke();
            ctx.restore();
        }

        for (const p of projectiles) {
            ctx.save();
            ctx.shadowBlur = 12;
            ctx.shadowColor = p.color || '#ff6b00';
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc((p.x - cameraX) * PIXEL_SIZE, (p.y - cameraY) * PIXEL_SIZE, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = p.color || '#ff6b00';
            ctx.beginPath();
            ctx.arc((p.x - cameraX) * PIXEL_SIZE, (p.y - cameraY) * PIXEL_SIZE, 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // Ammo boxes
        for (const box of ammoBoxes) {
            const px = (box.gx - cameraX) * PIXEL_SIZE;
            const py = ((box.gy + 1) - cameraY) * PIXEL_SIZE;
            const size = 6 * PIXEL_SIZE;
            const bob = Math.sin(box.bobPhase) * 2;
            const drawX = px - size / 2;
            const drawY = py - size + bob;
            if (imgAmmo.complete && imgAmmo.naturalWidth > 0) ctx.drawImage(imgAmmo, drawX, drawY, size, size);
            else {
                ctx.fillStyle = '#f39c12';
                ctx.fillRect(drawX, drawY, size, size);
                ctx.fillStyle = '#000';
                ctx.font = 'bold 10px Arial';
                ctx.textAlign = 'center';
                ctx.fillText('AMMO', px, drawY + size / 2 + 4);
            }
            ctx.save();
            ctx.fillStyle = '#fff';
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 2;
            ctx.font = 'bold 10px Arial';
            ctx.textAlign = 'center';
            ctx.strokeText(`x${box.remaining}`, px, drawY - 4);
            ctx.fillText(`x${box.remaining}`, px, drawY - 4);
            ctx.restore();
        }

        // Baricade (mai mari)
        for (const b of baricades) {
            const px = (b.gx - cameraX) * PIXEL_SIZE;
            const py = ((b.gy + 1) - cameraY) * PIXEL_SIZE;
            const size = 16 * PIXEL_SIZE;  // mărit de la 8 la 12
            const drawX = px - size / 2;
            const drawY = py - size;
            const img = b.dir === 'left' ? imgBaricadaLeft : imgBaricadaRight;
            if (img.complete && img.naturalWidth > 0) ctx.drawImage(img, drawX, drawY, size, size);
            else {
                ctx.fillStyle = b.dir === 'left' ? '#7f8c8d' : '#95a5a6';
                ctx.fillRect(drawX, drawY, size, size);
                ctx.fillStyle = '#000';
                ctx.font = 'bold 10px Arial';
                ctx.textAlign = 'center';
                ctx.fillText(b.dir === 'left' ? '◄' : '►', px, drawY + size / 2 + 4);
            }
        }

        // Uși
        for (const d of doors) {
            const px = (d.gx - cameraX) * PIXEL_SIZE;
            const py = ((d.gy + 1) - cameraY) * PIXEL_SIZE;
            const size = 16 * PIXEL_SIZE, tall = DOOR_H * PIXEL_SIZE;
            const drawX = px - size / 2;
            const drawY = py - tall;
            const img = d.open ? imgUsaDeschisa : imgUsaInchisa;
            if (img.complete && img.naturalWidth > 0) ctx.drawImage(img, drawX, drawY, size, tall);
            else {
                ctx.fillStyle = d.open ? '#c8a36b' : '#8e6e3c';
                ctx.fillRect(drawX, drawY, size, tall);
                ctx.fillStyle = '#fff';
                ctx.font = 'bold 10px Arial';
                ctx.textAlign = 'center';
                ctx.fillText(d.open ? '○' : '●', px, drawY + size / 2 + 4);
            }
        }

        // Fabrici (mai mari)
        for (const f of factories) {
            const px = (f.gx - cameraX) * PIXEL_SIZE;
            const py = ((f.gy + 1) - cameraY) * PIXEL_SIZE;
            const size = 24 * PIXEL_SIZE;  // mărit de la 16 la 24
            const drawX = px - size / 2;
            const drawY = py - size;
            let img;
            if (f.stage === 0) img = imgFabrica0;
            else if (f.stage === 1) img = imgFabrica1;
            else if (f.stage === 2) img = imgFabrica2;
            else img = imgFabrica3;
            if (img.complete && img.naturalWidth > 0) ctx.drawImage(img, drawX, drawY, size, size);
            else {
                ctx.fillStyle = f.stage < 4 ? '#7f8c8d' : '#c0392b';
                ctx.fillRect(drawX, drawY, size, size);
                ctx.fillStyle = '#fff';
                ctx.font = 'bold 10px Arial';
                ctx.textAlign = 'center';
                ctx.fillText(f.stage < 4 ? `Stage ${f.stage + 1}` : 'FABRICA', px, drawY + size / 2 + 4);
            }
            if (f.stage < 4) {
                const progress = f.stageTimer / f.stageDuration;
                ctx.fillStyle = '#000';
                ctx.fillRect(px - 30, drawY - 8, 60, 4);
                ctx.fillStyle = '#f39c12';
                ctx.fillRect(px - 30, drawY - 8, 60 * progress, 4);
            }
            ctx.save();
            ctx.fillStyle = '#fff';
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 2;
            ctx.font = 'bold 10px Arial';
            ctx.textAlign = 'center';
            ctx.strokeText(`👷 ${f.proletari.length}/8`, px, drawY - 12);
            ctx.fillText(`👷 ${f.proletari.length}/8`, px, drawY - 12);
            ctx.restore();
        }

        for (const npc of npcs) drawNpc(npc);
        ctx.globalAlpha = 1;

        // Tool beams
        if (isMouseDown) {
            if (currentMaterial.id === MATERIALS.LASER.id) {
                ctx.save();
                ctx.shadowBlur = 18;
                ctx.shadowColor = '#00cec9';
                ctx.strokeStyle = '#e0ffff';
                ctx.lineWidth = (brushSize * 2 + 1) * PIXEL_SIZE;
                ctx.beginPath();
                ctx.moveTo((mouseX - cameraX) * PIXEL_SIZE + PIXEL_SIZE / 2, 0);
                ctx.lineTo((mouseX - cameraX) * PIXEL_SIZE + PIXEL_SIZE / 2, (mouseY - cameraY) * PIXEL_SIZE);
                ctx.stroke();
                ctx.restore();
            } else if (currentMaterial.id === MATERIALS.FULGER.id) {
                ctx.save();
                ctx.shadowBlur = 12;
                ctx.shadowColor = '#ffeaa7';
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2;
                ctx.beginPath();
                let curX = (mouseX - cameraX) * PIXEL_SIZE;
                ctx.moveTo(curX, 0);
                for (let y = 0; y <= (mouseY - cameraY) * PIXEL_SIZE; y += 10) {
                    curX += (Math.random() * 12 - 6);
                    ctx.lineTo(curX, y);
                }
                ctx.stroke();
                ctx.restore();
            }
        }

        if (currentMaterial.id !== MATERIALS.LASER.id &&
            currentMaterial.id !== MATERIALS.FULGER.id &&
            currentMaterial.id !== MATERIALS.NPC_HETES.id &&
            currentMaterial.id !== MATERIALS.NPC_BOSS.id &&
            currentMaterial.id !== MATERIALS.NPC_BOY.id &&
            currentMaterial.id !== MATERIALS.NPC_PROLETAR.id &&
            currentMaterial.id !== MATERIALS.AMMO_BOX.id &&
            currentMaterial.id !== MATERIALS.BARICADA_L.id &&
            currentMaterial.id !== MATERIALS.BARICADA_R.id &&
            currentMaterial.id !== MATERIALS.FABRICA.id &&
            currentMaterial.id !== MATERIALS.USA.id) {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1;
            ctx.strokeRect(
                (mouseX - brushSize - cameraX) * PIXEL_SIZE,
                (mouseY - brushSize - cameraY) * PIXEL_SIZE,
                (brushSize * 2 + 1) * PIXEL_SIZE,
                (brushSize * 2 + 1) * PIXEL_SIZE
            );
        }
    }

    function drawNpc(npc) {
        const px = (npc.gx - cameraX) * PIXEL_SIZE;
        const bottomY = (npc.gy - cameraY) * PIXEL_SIZE;
        const bob = (npc.onGround && !npc.moving) ? Math.sin(npc.bobPhase) * 1.5 : 0;
        const hitFlash = npc.hitFlash > 0;
        ctx.globalAlpha = npc.inFactory ? 0.3 : 1;
        const alpha = npc.inFactory ? 0.3 : 1.0;

        if (npc.type === 'hetes') {
            const img = npc.laserEyes ? imgHetesLaser : imgHetesFront;
            const size = 16 * PIXEL_SIZE;
            const drawX = px - size / 2;
            const drawY = bottomY - size + bob;
            if (img.complete && img.naturalWidth > 0) {
                ctx.save();
                if (npc.facing === -1) { ctx.translate(px, 0); ctx.scale(-1, 1); ctx.drawImage(img, -size / 2, drawY, size, size); }
                else ctx.drawImage(img, drawX, drawY, size, size);
                ctx.restore();
            } else {
                ctx.fillStyle = hitFlash ? '#fff' : '#ff6b6b';
                ctx.beginPath();
                ctx.arc(px, bottomY - size / 2, 10, 0, Math.PI * 2);
                ctx.fill();
            }
            if (npc.laserEyes) {
                ctx.save();
                ctx.shadowBlur = 20;
                ctx.shadowColor = '#ff0000';
                ctx.fillStyle = '#ff0000';
                const eyeOffset = npc.facing * 4 * PIXEL_SIZE;
                const eyeY = bottomY - size / 2;
                ctx.beginPath();
                ctx.arc(px + eyeOffset, eyeY - 3 * PIXEL_SIZE + bob, 5, 0, Math.PI * 2);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(px + eyeOffset, eyeY + 3 * PIXEL_SIZE + bob, 5, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
            drawHpBar(npc, px, drawY - 8 + bob, 60);
        } else if (npc.type === 'boss') {
            const img = npc.facing === -1 ? imgBossLeft : imgBossRight;
            const size = 22 * PIXEL_SIZE;
            const drawX = px - size / 2;
            const drawY = bottomY - size + bob;
            if (img.complete && img.naturalWidth > 0) {
                ctx.save();
                if (hitFlash) ctx.globalAlpha = 0.7;
                ctx.drawImage(img, drawX, drawY, size, size);
                if (hitFlash) { ctx.globalAlpha = 0.5; ctx.fillStyle = '#fff'; ctx.fillRect(drawX, drawY, size, size); }
                ctx.restore();
            } else {
                ctx.fillStyle = hitFlash ? '#fff' : '#2ecc71';
                ctx.beginPath();
                ctx.arc(px, bottomY - size / 2, 15, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.save();
            ctx.fillStyle = npc.bossMode === 'rocket' ? '#ff6b00' : '#00cec9';
            ctx.font = 'bold 10px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(npc.bossMode === 'rocket' ? '🚀' : '⚔️', px, drawY - 4 + bob);
            ctx.restore();
            if (npc.swordSwing > 0) {
                ctx.save();
                ctx.globalAlpha = npc.swordSwing / 20;
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 3;
                ctx.shadowBlur = 15;
                ctx.shadowColor = '#00cec9';
                const swingX = px + npc.facing * 3 * PIXEL_SIZE;
                ctx.beginPath();
                ctx.arc(swingX, bottomY - size / 2, 3 * PIXEL_SIZE, -Math.PI / 3, Math.PI / 3);
                ctx.stroke();
                ctx.restore();
            }
            drawHpBar(npc, px, drawY - 8 + bob, 90);
        } else if (npc.type === 'boykisser') {
            const useAk = npc.aiming;
            let img;
            if (useAk) img = npc.facing === -1 ? imgBoyAkLeft : imgBoyAkRight;
            else img = npc.facing === -1 ? imgBoyLeft : imgBoyRight;
            const size = 16 * PIXEL_SIZE;
            const drawX = px - size / 2;
            const drawY = bottomY - size + bob;
            if (img.complete && img.naturalWidth > 0) {
                ctx.save();
                if (hitFlash) ctx.globalAlpha = 0.7;
                ctx.drawImage(img, drawX, drawY, size, size);
                if (hitFlash) { ctx.globalAlpha = 0.5; ctx.fillStyle = '#fff'; ctx.fillRect(drawX, drawY, size, size); }
                ctx.restore();
            } else {
                ctx.fillStyle = hitFlash ? '#fff' : '#f368e0';
                ctx.beginPath();
                ctx.arc(px, bottomY - size / 2, 10, 0, Math.PI * 2);
                ctx.fill();
            }
            drawAmmoBar(npc, px, drawY - 14 + bob);
            drawHpBar(npc, px, drawY - 8 + bob, 60);
        } else if (npc.type === 'proletar') {
            const useWork = npc.working;
            let img;
            if (useWork) img = npc.facing === -1 ? imgProletarWorkLeft : imgProletarWorkRight;
            else img = npc.facing === -1 ? imgProletarLeft : imgProletarRight;
            const size = 16 * PIXEL_SIZE;
            const drawX = px - size / 2;
            const drawY = bottomY - size + bob;
            ctx.save();
            ctx.globalAlpha = alpha;
            if (img.complete && img.naturalWidth > 0) ctx.drawImage(img, drawX, drawY, size, size);
            else {
                ctx.fillStyle = '#e17055';
                ctx.beginPath();
                ctx.arc(px, bottomY - size / 2, 10, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
            drawHpBar(npc, px, drawY - 8 + bob, 50);
        }
    }

    function drawAmmoBar(npc, px, barY) {
        const barW = 50, barX = px - barW / 2;
        ctx.fillStyle = '#000';
        ctx.fillRect(barX, barY, barW, 3);
        ctx.fillStyle = npc.ammo > 0 ? '#f39c12' : '#666';
        ctx.fillRect(barX, barY, barW * Math.max(0, npc.ammo / npc.maxAmmo), 3);
        if (npc.reloadTimer > 0) {
            ctx.fillStyle = '#ff0000';
            ctx.fillRect(barX, barY - 4, barW * (1 - npc.reloadTimer / 180), 2);
        }
    }

    function drawHpBar(npc, px, py, width) {
        const hpRatio = Math.max(0, npc.hp / npc.maxHp);
        const barH = 4;
        ctx.fillStyle = '#000';
        ctx.fillRect(px - width / 2, py, width, barH);
        ctx.fillStyle = hpRatio > 0.5 ? '#2ecc71' : hpRatio > 0.25 ? '#f1c40f' : '#e74c3c';
        ctx.fillRect(px - width / 2, py, width * hpRatio, barH);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.strokeRect(px - width / 2, py, width, barH);
    }

    // Ștergător: 3 apăsări pe același NPC / obiect îl șterg
    function eraseClick(x, y) {
        const hit = (list, hw, h) => [...list].reverse().find(o => Math.abs(o.gx - x) <= hw && y <= o.gy + 1 && y > o.gy - (h || o.height));
        const t = hit(npcs, 5) || hit(ammoBoxes, 3, 6) || hit(baricades, 8, 12) || hit(doors, 8, 24) || hit(factories, 12, 24) || hit(marks, 4, 8);
        if (!t) return;
        const now = Date.now();
        t.hits = now - (t.hitAt || 0) < 2000 ? t.hits + 1 : 1;
        t.hitAt = now;
        if (t.hits < 3) return showToast(`Ștergere ${t.hits}/3`, '#636e72');
        t.dead = true;
        npcs = npcs.filter(o => o !== t);
        ammoBoxes = ammoBoxes.filter(o => o !== t);
        baricades = baricades.filter(o => o !== t);
        doors = doors.filter(o => o !== t);
        factories = factories.filter(o => o !== t);
        marks = marks.filter(o => o !== t);
        showToast('Șters!', '#c0392b');
    }

    function applyBrush(gx, gy) {
        if (currentMaterial.id === MATERIALS.STERGATOR.id) return;
        if (currentMaterial.id === MATERIALS.LASER.id || currentMaterial.id === MATERIALS.FULGER.id) return;

        if (currentMaterial.id === MATERIALS.NPC_HETES.id) { spawnNpc('hetes', gx, gy); return; }
        if (currentMaterial.id === MATERIALS.NPC_BOSS.id) { spawnNpc('boss', gx, gy); return; }
        if (currentMaterial.id === MATERIALS.NPC_BOY.id) { spawnNpc('boykisser', gx, gy); return; }
        if (currentMaterial.id === MATERIALS.NPC_PROLETAR.id) { spawnNpc('proletar', gx, gy); return; }
        if (currentMaterial.id === MATERIALS.AMMO_BOX.id) { spawnAmmoBox(gx, gy); return; }
        if (currentMaterial.id === MATERIALS.BARICADA_L.id) { spawnBarricade(gx, gy, 'left'); return; }
        if (currentMaterial.id === MATERIALS.BARICADA_R.id) { spawnBarricade(gx, gy, 'right'); return; }
        if (currentMaterial.id === MATERIALS.FABRICA.id) { spawnFactory(gx, gy, true); return; }  // construită de tine
        if (currentMaterial.id === MATERIALS.USA.id) { spawnDoor(gx, gy); return; }

        for (let dy = -brushSize; dy <= brushSize; dy++) {
            for (let dx = -brushSize; dx <= brushSize; dx++) {
                let nx = gx + dx;
                let ny = gy + dy;
                if (nx >= 0 && nx < GRID_WIDTH && ny >= 0 && ny < GRID_HEIGHT) {
                    let target = grid[ny][nx];
                    if (currentMaterial.id === 0) grid[ny][nx] = EMPTY_CELL();
                    else if (target.id === 0) {
                        let cellColor = null;
                        if (currentMaterial.dynamicColor) cellColor = currentMaterial.color;
                        let initialLife = currentMaterial.life || 0;
                        grid[ny][nx] = { id: currentMaterial.id, life: initialLife, color: cellColor };
                    }
                }
            }
        }
    }

    window.setStaliniumColor = function(hexColor) { MATERIALS.STALINIUM.color = hexColor; };

    // ========== AUTO-SAVE ==========
    const AUTOSAVE_KEY = 'sandbox_soviet_v2_autosave';
    let lastAutosave = 0;
    const AUTOSAVE_INTERVAL = 2 * 60 * 1000;

    function autosave() {
        const now = Date.now();
        const saveData = {
            timestamp: now, version: 12,
            data: packGrid(grid),
            npcs: npcs.map(n => ({
                type: n.type, gx: n.gx, gy: n.gy, hp: n.hp, maxHp: n.maxHp,
                facing: n.facing, bossMode: n.bossMode,
                ammo: n.ammo, maxAmmo: n.maxAmmo,
                burstRemaining: n.burstRemaining, reloadTimer: n.reloadTimer
            })),
            ammoBoxes: ammoBoxes.map(b => ({ gx: b.gx, gy: b.gy, remaining: b.remaining })),
            baricades: baricades.map(b => ({ gx: b.gx, gy: b.gy, dir: b.dir })),
            factories: factories.map(f => ({
                gx: f.gx, gy: f.gy, stage: f.stage, stageTimer: f.stageTimer,
                builtByPlayer: f.builtByPlayer, ide: f.ide
            })),
            markers: marks.map(m => ({ gx: m.gx, gy: m.gy, ide: m.ide })),
            doors: doors.map(d => ({ gx: d.gx, gy: d.gy, open: d.open }))
        };
        try { localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(saveData)); }
        catch (e) { showToast('Autosave nereușit: memoria browserului e plină', '#c0392b'); }
        lastAutosave = now;
    }

    window.saveSandboxState = function() {
        const slot = document.getElementById('sb-slot-select').value || 'slot_1';
        currentSaveSlot = slot;
        const saveData = {
            timestamp: Date.now(), version: 12,
            data: packGrid(grid),
            npcs: npcs.map(n => ({
                type: n.type, gx: n.gx, gy: n.gy, hp: n.hp, maxHp: n.maxHp,
                facing: n.facing, bossMode: n.bossMode,
                ammo: n.ammo, maxAmmo: n.maxAmmo,
                burstRemaining: n.burstRemaining, reloadTimer: n.reloadTimer
            })),
            ammoBoxes: ammoBoxes.map(b => ({ gx: b.gx, gy: b.gy, remaining: b.remaining })),
            baricades: baricades.map(b => ({ gx: b.gx, gy: b.gy, dir: b.dir })),
            factories: factories.map(f => ({
                gx: f.gx, gy: f.gy, stage: f.stage, stageTimer: f.stageTimer,
                builtByPlayer: f.builtByPlayer, ide: f.ide
            })),
            markers: marks.map(m => ({ gx: m.gx, gy: m.gy, ide: m.ide })),
            doors: doors.map(d => ({ gx: d.gx, gy: d.gy, open: d.open }))
        };
        try { localStorage.setItem(`sandbox_soviet_v2_${slot}`, JSON.stringify(saveData)); }
        catch (e) { return showToast('Nu încape: folosește Export Fișier', '#c0392b'); }
        showToast(`Salvat în "${slot}"!`, '#27ae60');
    };

    window.loadSandboxState = function() {
        const slot = document.getElementById('sb-slot-select').value || 'slot_1';
        currentSaveSlot = slot;
        const saved = localStorage.getItem(`sandbox_soviet_v2_${slot}`);
        if (!saved) return showToast(`Nu există salvare în "${slot}"!`, '#c0392b');
        try {
            const parsed = JSON.parse(saved);
            if (!parsed.data) {
                return showToast("Dimensiuni invalide în salvare!", '#c0392b');
            }
            loadFromData(parsed);
            showToast(`Încărcat din "${slot}"!`, '#2980b9');
        } catch (e) {
            showToast("Eroare la citirea salvării.", '#c0392b');
        }
    };

    // comprimare: [câte, id, life, color] pentru căsuțe identice la rând
    function packGrid(g) {
        const r = [];
        let last = null;
        for (const row of g) for (const c of row) {
            if (last && last[1] === c.id && last[2] === c.life && last[3] === c.color) last[0]++;
            else r.push(last = [1, c.id, c.life, c.color]);
        }
        return { w: g[0].length, h: g.length, r };
    }
    function unpackGrid(d) {
        if (Array.isArray(d)) return d; // salvare veche, necomprimată
        const g = Array.from({ length: d.h }, () => []);
        let i = 0;
        for (const [count, id, life, color] of d.r)
            for (let k = 0; k < count; k++, i++) g[(i / d.w) | 0].push({ id, life, color });
        return g;
    }

    function loadFromData(parsed) {
        loading = true;
        parsed.data = unpackGrid(parsed.data);
        // salvare de altă mărime: copiază pe o hartă nouă, aliniată la fund
        const off = GRID_HEIGHT - parsed.data.length;
        grid = createGrid();
        nextGrid = createGrid();
        parsed.data.forEach((row, y) => row.forEach((c, x) => {
            if (y + off >= 0 && x < GRID_WIDTH) grid[y + off][x] = c;
        }));
        for (const k of ['npcs', 'ammoBoxes', 'baricades', 'factories', 'doors'])
            for (const o of parsed[k] || []) o.gy = Math.max(1, o.gy + off);
        npcs = []; ammoBoxes = []; baricades = []; factories = []; doors = []; marks = [];
        if (parsed.npcs) {
            for (const n of parsed.npcs) {
                spawnNpc(n.type, n.gx, n.gy);
                const last = npcs[npcs.length - 1];
                if (last) {
                    last.hp = n.hp; last.maxHp = n.maxHp; last.facing = n.facing;
                    if (n.bossMode) last.bossMode = n.bossMode;
                    if (n.ammo !== undefined) last.ammo = n.ammo;
                    if (n.maxAmmo !== undefined) last.maxAmmo = n.maxAmmo;
                    if (n.burstRemaining !== undefined) last.burstRemaining = n.burstRemaining;
                    if (n.reloadTimer !== undefined) last.reloadTimer = n.reloadTimer;
                }
            }
        }
        if (parsed.ammoBoxes) {
            for (const b of parsed.ammoBoxes) {
                spawnAmmoBox(b.gx, b.gy);
                const last = ammoBoxes[ammoBoxes.length - 1];
                if (last) last.remaining = b.remaining;
            }
        }
        if (parsed.baricades) {
            for (const b of parsed.baricades) spawnBarricade(b.gx, b.gy, b.dir);
        }
        if (parsed.factories) {
            for (const f of parsed.factories) {
                spawnFactory(f.gx, f.gy, f.builtByPlayer || false);
                const last = factories[factories.length - 1];
                if (last) {
                    last.stage = f.stage || 0;
                    last.stageTimer = f.stageTimer || 0;
                }
            }
        }
        if (parsed.doors) {
            for (const d of parsed.doors) spawnDoor(d.gx, d.gy);
        }
        loading = false;
    }

    window.exportSandboxFile = function() {
        const saveData = JSON.stringify({
            gridWidth: GRID_WIDTH, gridHeight: GRID_HEIGHT,
            data: packGrid(grid),
            npcs: npcs.map(n => ({ type: n.type, gx: n.gx, gy: n.gy, hp: n.hp, maxHp: n.maxHp, facing: n.facing, ammo: n.ammo })),
            ammoBoxes: ammoBoxes.map(b => ({ gx: b.gx, gy: b.gy, remaining: b.remaining })),
            baricades: baricades.map(b => ({ gx: b.gx, gy: b.gy, dir: b.dir })),
            factories: factories.map(f => ({ gx: f.gx, gy: f.gy, stage: f.stage, stageTimer: f.stageTimer, builtByPlayer: f.builtByPlayer, ide: f.ide })),
            markers: marks.map(m => ({ gx: m.gx, gy: m.gy, ide: m.ide })),
            doors: doors.map(d => ({ gx: d.gx, gy: d.gy, open: d.open }))
        });
        const blob = new Blob([saveData], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `sandbox_soviet_${currentSaveSlot}_${Date.now()}.json`;
        a.click();
    };

    window.importSandboxFile = function(event) {
        const file = event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const parsed = JSON.parse(e.target.result);
                if (!parsed.data) {
                    return showToast("Fișier invalid (dimensiuni greșite)!", '#c0392b');
                }
                loadFromData(parsed);
                showToast("Fișier importat cu succes!", '#27ae60');
            } catch (err) { showToast("Fișier invalid!", '#c0392b'); }
        };
        reader.readAsText(file);
    };

    function showToast(msg, color) {
        let toast = document.getElementById('sb-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'sb-toast';
            toast.style.cssText = `position: fixed; top: 20px; right: 20px; z-index: 9999; padding: 10px 18px; border-radius: 6px; color: #fff; font-family: 'Segoe UI', sans-serif; font-weight: bold; box-shadow: 0 4px 12px rgba(0,0,0,0.5); transition: opacity 0.3s;`;
            document.body.appendChild(toast);
        }
        toast.style.background = color || '#333';
        toast.innerText = msg;
        toast.style.opacity = '1';
        clearTimeout(toast._timer);
        toast._timer = setTimeout(() => { toast.style.opacity = '0'; }, 2000);
    }

    function createSandboxUI() {
        let oldUi = document.getElementById('sandbox-ui');
        if (oldUi) oldUi.remove();

        const container = document.getElementById('game-container');
        if (container) {
            container.style.display = 'flex';
            container.style.flexDirection = 'row';
            container.style.alignItems = 'flex-start';
            container.style.justifyContent = 'center';
            container.style.gap = '15px';
        }

        const ui = document.createElement('div');
        ui.id = 'sandbox-ui';
        ui.style.cssText = `
            position: relative; z-index: 1000;
            background: rgba(20, 20, 25, 0.95); border: 2px solid #ea2027;
            padding: 12px; border-radius: 8px; color: white; width: 320px;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; font-size: 12px;
            display: flex; flex-direction: column; gap: 8px; box-shadow: 0 4px 15px rgba(0,0,0,0.6);
            max-height: 90vh; overflow-y: auto; flex-shrink: 0;
        `;

        let title = document.createElement('div');
        title.style.cssText = 'font-weight: bold; color: #ea2027; font-size: 15px; text-align: center; text-transform: uppercase; letter-spacing: 1px;';
        title.innerText = 'SANDBOX (URSS EDITION V2)';
        ui.appendChild(title);

        let categoryContainer = document.createElement('div');
        categoryContainer.style.cssText = 'display: flex; flex-direction: column; gap: 8px; max-height: 200px; flex-shrink: 0; overflow-y: auto; padding-right: 4px;';

        Object.values(CATEGORIES).forEach(catName => {
            let catHeader = document.createElement('div');
            catHeader.style.cssText = 'font-weight: bold; color: #ff9f1a; font-size: 11px; margin-top: 4px; border-bottom: 1px solid #444; padding-bottom: 2px;';
            catHeader.innerText = catName;
            categoryContainer.appendChild(catHeader);

            let btnGroup = document.createElement('div');
            btnGroup.style.cssText = 'display: flex; flex-wrap: wrap; gap: 4px; margin-top: 3px;';

            Object.keys(MATERIALS).forEach(k => {
                let m = MATERIALS[k];
                if (m.category === catName && m.id !== MATERIALS.ABUR.id && m.id !== MATERIALS.PLOAIE.id) {
                    let btn = document.createElement('button');
                    btn.innerText = m.name;
                    btn.dataset.matId = m.id;
                    btn.style.cssText = `background: ${m.color}; color: #fff; border: 2px solid rgba(255,255,255,0.3); padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 10px; font-weight: bold; text-shadow: 1px 1px 1px #000; transition: transform 0.1s, border-color 0.1s;`;
                    btn.onmouseover = () => btn.style.transform = 'scale(1.05)';
                    btn.onmouseout = () => btn.style.transform = 'scale(1)';
                    btn.onclick = () => {
                        currentMaterial = m;
                        if (selectedButton) { selectedButton.style.borderColor = 'rgba(255,255,255,0.3)'; selectedButton.style.boxShadow = 'none'; }
                        btn.style.borderColor = '#fff';
                        btn.style.boxShadow = '0 0 8px #fff';
                        selectedButton = btn;
                    };
                    if (m.id === currentMaterial.id) { btn.style.borderColor = '#fff'; btn.style.boxShadow = '0 0 8px #fff'; selectedButton = btn; }
                    btnGroup.appendChild(btn);
                }
            });
            categoryContainer.appendChild(btnGroup);
        });
        ui.appendChild(categoryContainer);

        let controls = document.createElement('div');
        controls.style.cssText = 'display: flex; flex-direction: column; gap: 6px; border-top: 1px solid #444; padding-top: 8px;';
        controls.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center;">
                <span>Dimensiune Pensulă / Laser:</span>
                <input type="range" id="sb-brush" min="1" max="10" value="${brushSize}" style="width: 120px;">
            </div>
            <div style="display: flex; gap: 6px; align-items: center;">
                <label style="font-size:11px;">Slot Salvare:</label>
                <select id="sb-slot-select" style="flex:1; background:#222; color:#fff; border:1px solid #555; padding:4px; border-radius:4px;">
                    <option value="slot_1">Slot 1</option>
                    <option value="slot_2">Slot 2</option>
                    <option value="slot_3">Slot 3</option>
                    <option value="slot_4">Slot 4</option>
                </select>
            </div>
            <div style="display: flex; gap: 6px;">
                <button onclick="window.saveSandboxState()" style="flex:1; background:#27ae60; color:#fff; border:none; padding:5px; border-radius:4px; cursor:pointer; font-weight:bold;">Salvează</button>
                <button onclick="window.loadSandboxState()" style="flex:1; background:#2980b9; color:#fff; border:none; padding:5px; border-radius:4px; cursor:pointer; font-weight:bold;">Încarcă</button>
            </div>
            <div style="display: flex; gap: 6px;">
                <button onclick="window.exportSandboxFile()" style="flex:1; background:#8e44ad; color:#fff; border:none; padding:5px; border-radius:4px; cursor:pointer; font-weight:bold;">Export Fișier</button>
                <input type="file" id="sb-file-input" style="display:none;" onchange="window.importSandboxFile(event)">
                <button onclick="document.getElementById('sb-file-input').click()" style="flex:1; background:#d35400; color:#fff; border:none; padding:5px; border-radius:4px; cursor:pointer; font-weight:bold;">Import Fișier</button>
            </div>
            <div style="display: flex; gap: 6px;">
                <button id="sb-pause" style="flex:1; background:#444; color:#fff; border:none; padding:5px; border-radius:4px; cursor:pointer; font-weight:bold;">Pauză</button>
                <button id="sb-clear" style="flex:1; background:#c0392b; color:#fff; border:none; padding:5px; border-radius:4px; cursor:pointer; font-weight:bold;">Curăță tot</button>
                <button id="sb-clear-npcs" style="flex:1; background:#e67e22; color:#fff; border:none; padding:5px; border-radius:4px; cursor:pointer; font-weight:bold;">Șterge NPC</button>
            </div>
            <div style="display: flex; gap: 6px; margin-top: 6px; font-size: 11px; color: #aaa;">
                <span>🖱️ Trage cu mouse-ul pentru a muta harta (pan)</span>
            </div>
            <button onclick="window.backToMain()" style="background:#555; color:#fff; border:none; padding:6px; border-radius:4px; cursor:pointer; margin-top:2px; font-weight:bold;">Înapoi la meniu</button>
        `;
        ui.appendChild(controls);
        if (container) container.appendChild(ui); else document.body.appendChild(ui);

        document.getElementById('sb-brush').oninput = (e) => { brushSize = parseInt(e.target.value); };
        document.getElementById('sb-pause').onclick = (e) => {
            isPaused = !isPaused;
            e.target.innerText = isPaused ? 'Continuă' : 'Pauză';
        };
        document.getElementById('sb-clear').onclick = () => {
            grid = createGrid(); npcs = []; projectiles = []; explosions = []; particles = [];
            laserBeams = []; ammoBoxes = []; baricades = []; factories = []; doors = []; marks = [];
        };
        document.getElementById('sb-clear-npcs').onclick = () => {
            npcs = []; projectiles = []; ammoBoxes = [];
        };
    }

    // ========== INPUT ==========
    canvas.addEventListener('mousedown', (e) => {
        if (window.currentMode !== 'SANDBOX') return;
        if (e.button === 1 || e.shiftKey) {
            isPanning = true;
            panStartX = e.clientX; panStartY = e.clientY;
            panStartCamX = cameraX; panStartCamY = cameraY;
            return;
        }
        isMouseDown = true;
        updateMousePos(e);
        if (currentMaterial.id === MATERIALS.STERGATOR.id) eraseClick(mouseX, mouseY);
        else applyBrush(mouseX, mouseY);
    });

    canvas.addEventListener('mousemove', (e) => {
        if (window.currentMode !== 'SANDBOX') return;
        if (isPanning) {
            const rect = canvas.getBoundingClientRect();
            const dx = (e.clientX - panStartX) / rect.width * VIEW_W;
            const dy = (e.clientY - panStartY) / rect.height * VIEW_H;
            cameraX = Math.max(0, Math.min(GRID_WIDTH - VIEW_W, panStartCamX - Math.round(dx)));
            cameraY = Math.max(0, Math.min(GRID_HEIGHT - VIEW_H, panStartCamY - Math.round(dy)));
            return;
        }
        updateMousePos(e);
    });

    window.addEventListener('mouseup', (e) => {
        if (e.button === 1 || e.shiftKey) { isPanning = false; return; }
        isMouseDown = false;
    });

    window.addEventListener('keydown', (e) => {
        if (window.currentMode !== 'SANDBOX') return;
        const speed = 4;
        if (e.key === 'ArrowLeft') { cameraX = Math.max(0, cameraX - speed); e.preventDefault(); }
        if (e.key === 'ArrowRight') { cameraX = Math.min(GRID_WIDTH - VIEW_W, cameraX + speed); e.preventDefault(); }
        if (e.key === 'ArrowUp') { cameraY = Math.max(0, cameraY - speed); e.preventDefault(); }
        if (e.key === 'ArrowDown') { cameraY = Math.min(GRID_HEIGHT - VIEW_H, cameraY + speed); e.preventDefault(); }
    });

    function updateMousePos(e) {
        const rect = canvas.getBoundingClientRect();
        let mx = Math.floor((e.clientX - rect.left) / rect.width * VIEW_W) + cameraX;
        let my = Math.floor((e.clientY - rect.top) / rect.height * VIEW_H) + cameraY;
        mouseX = Math.max(0, Math.min(GRID_WIDTH - 1, mx));
        mouseY = Math.max(0, Math.min(GRID_HEIGHT - 1, my));
    }

    window.startSandboxMode = function() {
        if (typeof hideAllMenus === 'function') hideAllMenus();
        if (typeof stopMenuMusic === 'function') stopMenuMusic();

        window.currentMode = 'SANDBOX';
        window.gameActive = true;

        // Canvas-ul afișează doar VIEW_W × VIEW_H celule
        canvas.width = VIEW_W * PIXEL_SIZE;
        canvas.height = VIEW_H * PIXEL_SIZE;
        const fit = Math.min(1, (window.innerHeight - 50) / canvas.height);
        canvas.style.width = (canvas.width * fit) + 'px';
        canvas.style.height = (canvas.height * fit) + 'px';

        grid = createGrid();
        npcs = []; projectiles = []; explosions = []; particles = [];
        laserBeams = []; ammoBoxes = []; baricades = []; factories = []; doors = []; marks = [];
        cameraX = 0; cameraY = 0;

        // Autosave la început
        const autosaved = localStorage.getItem(AUTOSAVE_KEY);
        if (autosaved) {
            try {
                const parsed = JSON.parse(autosaved);
                const age = Date.now() - parsed.timestamp;
                if (age < 2 * 60 * 1000) {
                    loadFromData(parsed);
                    showToast("Autosave restaurat!", '#27ae60');
                }
            } catch (e) {}
        }

        createSandboxUI();

        // Bară de pan jos
        const panBar = document.createElement('div');
        panBar.id = 'sb-pan-bar';
        panBar.style.cssText = `
            position: fixed; bottom: 0; left: 0; width: 100%; height: 40px;
            background: rgba(20, 20, 25, 0.95); border-top: 2px solid #ea2027;
            display: flex; align-items: center; justify-content: center; gap: 10px;
            z-index: 1001; padding: 0 20px;
        `;
        panBar.innerHTML = `
            <span style="color:#fff; font-size:12px; font-family:Arial;">⬅️ Pan:</span>
            <input type="range" id="sb-pan-x" min="0" max="${GRID_WIDTH - VIEW_W}" value="0" style="flex:1; max-width:600px;">
            <span style="color:#fff; font-size:11px;">➡️</span>
        `;
        document.body.appendChild(panBar);

        document.getElementById('sb-pan-x').oninput = (e) => { cameraX = parseInt(e.target.value); };

        sndSandboxBgm.currentTime = 0;
        sndSandboxBgm.play().catch(e => {});

        function loop() {
            if (window.currentMode !== 'SANDBOX') {
                sndSandboxBgm.pause();
                sndSandboxBgm.currentTime = 0;
                autosave();
                let ui = document.getElementById('sandbox-ui');
                if (ui) ui.remove();
                let pb = document.getElementById('sb-pan-bar');
                if (pb) pb.remove();
                return;
            }

            // Actualizează bara de pan
            const panX = document.getElementById('sb-pan-x');
            const panY = document.getElementById('sb-pan-y');
            if (panX) panX.value = cameraX;
            const bar = document.getElementById('sb-pan-bar');
            if (bar) {
                const r = canvas.getBoundingClientRect();
                Object.assign(bar.style, { top: r.bottom + 'px', bottom: 'auto', left: r.left + 'px', width: r.width + 'px', boxSizing: 'border-box' });
            }

            if (isMouseDown && currentMaterial.id !== MATERIALS.LASER.id &&
                currentMaterial.id !== MATERIALS.FULGER.id &&
                currentMaterial.id !== MATERIALS.NPC_HETES.id &&
                currentMaterial.id !== MATERIALS.NPC_BOSS.id &&
                currentMaterial.id !== MATERIALS.NPC_BOY.id &&
                currentMaterial.id !== MATERIALS.NPC_PROLETAR.id &&
                currentMaterial.id !== MATERIALS.AMMO_BOX.id &&
                currentMaterial.id !== MATERIALS.BARICADA_L.id &&
                currentMaterial.id !== MATERIALS.BARICADA_R.id &&
                currentMaterial.id !== MATERIALS.FABRICA.id &&
                currentMaterial.id !== MATERIALS.USA.id) {
                applyBrush(mouseX, mouseY);
            }

            if (Date.now() - lastAutosave > AUTOSAVE_INTERVAL) autosave();

            processToolBeams();
            updateNpcs();
            updateProjectiles();
            updateEffects();
            updatePhysics();
            drawSandbox();
            requestAnimationFrame(loop);
        }
        requestAnimationFrame(loop);
    };
    // ========== BURGHEZ + IDEOLOGII + TERITORII ==========
    const img = src => { const i = new Image(); i.src = src; return i; };
    const bImg = ['left', 'right', 'afaceri-left', 'afaceri-right'].map(s => img(`boykisser-burghez-${s}.png`));
    const IDE = {
        neutru: ['nerevendicat', 'Teritoriu neutru', '', ['Acest teritoriu nu a fost revendicat de către cineva încă.', 'Chiar și fără ideologie, comuniștii ar găsi o metodă să te acuze de fascism.']],
        capital: ['anarhist-capital', 'Anarho-capitalism', 'Corporatocrație', ['Abolirea statului, menținerea proprietății private.', 'Burghezia controlează.', 'De la fabrici până la drumuri, totul este privatizat.', 'Teritoriile sunt apărate de mercenari finanțați de burghezie.', 'Corporațiile pot deține o parte mare din teritorii și pot opri orice altă concurență capitalistă.']],
        ancom: ['anarhist-comun', 'Anarho-comunism', 'Militianism Proletar', ['Abolirea statului, proprietate publică.', 'Comunele libere sunt administrate de sovietele formate din proletariat.', 'Împărțirea resurselor în mod egal.', 'Comunele pot fi apărate de milițiile voluntare ale muncitorilor.']],
        comun: ['comun', 'Comunism', 'Marxism-Leninism • Bolșevism • Industrialism Socialist • Internaționalism', ['Născut din lupta împotriva exploatării burgheze și a tiraniei, Comunismul urmărește preluarea mijloacelor de producție de către clasa muncitoare. Sub steagul roșu al proletariatului, fabricile, resursele și teritoriile aparțin celor care muncesc.', 'Bolșevismul, aripa revoluționară, respinge orice formă capitalistă și contrarevoluționară, cu o mobilizare rapidă pentru zdrobirea inamicilor proletariatului.', 'Industrializare, construirea fabricilor și a uzinelor spre folosul proletariatului. Producția continuă pentru a obține tehnologie avansată împotriva capitalismului și a forței fasciste.', 'Eliberarea tuturor teritoriilor de sub capitalism și unirea internațională a proletarilor. Continuarea revoluției.']],
        hetes: ['hetesian-master', 'Hetesism', 'Accelerationism • Antiboykisserism • Autocrație Hetesiană • Stratocrație Paramilitară • Ultramilitarism', ['Sub steagul Hetesian, Accelerationismul nu este un simplu război, ci distrugerea vechii civilizații corupte de către Ciuma Roșie, Virusul Burghez și Furry.', 'Din ura față de amenințarea Boykisser, această doctrină respinge orice armistițiu sau compromis. Orice ar fi, atât timp cât este Boykisser, trebuie exterminat.', 'Un singur lider, Hetes Gydus, având voința și legea supremă. Întreg teritoriul este disciplinat și supus în totalitate viziunii comandantului.', 'Statul nu are nevoie de civili, doar de luptători. Sub conducerea organizației paramilitare Hetes Gruppe (HG) se află doar disciplina noastră. Întreaga economie are scopul de a continua războiul de exterminare.']],
        verde: ['verdianist', 'Verdianism', 'Fascism • Suprematism Verdian • Sistemul Verdian • Ultranaționalism • Corporatism Autoritar', ['Totul în stat, nimic în afara statului, nimic împotriva statului. Individul este subordonat voinței regimului condus de Bossu Verde, iar ordinea, disciplina și forța militară sunt singurele valori recunoscute. Această doctrină se opune Ciumei Roșii asupritoare și capitalismului.', 'Doctrina purității și a superiorității absolute a Verdienilor. Celelalte facțiuni sunt forme inferioare menite să slujească, deci teritoriile trebuie cucerite.', 'Forma supremă de control totalitar. Teritoriul este supravegheat pentru a putea distruge orice influență a altor rase inferioare, menite să slujească Verdienii.', 'Un fanatism neîmpăcat și o ostilitate totală față de oricine nu aparține regimului. Ultranaționalismul mobilizează fiecare resursă și fiecare luptător într-o cruciadă agresivă pentru dominația hărții, respingând orice diplomație.', 'Statul funcționează ca o mega-corporație condusă cu mână de fier de Bossu Verde. Fabricile, resursele și muncitorii sunt organizați strict în bresle controlate de regim.']]
    };
    Object.values(IDE).forEach(d => { d.img = img(d[0] + '.png'); });
    MATERIALS.NPC_BURGHEZ = { id: 32, name: 'Boykisser Burghez', color: '#d4af37', category: CATEGORIES.NPC, type: 'npc_spawn' };
    MATERIALS.MARCATOR = { id: 33, name: 'Marcator Teritorio-Ideologic', color: '#8e44ad', category: CATEGORIES.TOOLS, type: 'tool_mark' };
    BY_ID[32] = MATERIALS.NPC_BURGHEZ; BY_ID[33] = MATERIALS.MARCATOR;
    let showNpcIde = true, showTerr = true;

    const near = (a, b, r) => Math.abs(a.gx - b.gx) <= r && Math.abs(a.gy - b.gy) <= 30;
    const crowd = p => npcs.filter(o => !o.dead && o.type === 'proletar' && near(o, p, 40)).length;
    const ideOf = n => ({ burghez: 'capital', boykisser: 'comun', hetes: 'hetes', hg: 'hetes', boss: 'verde' })[n.type] || n.ide || (crowd(n) > 1 ? 'ancom' : 'neutru');
    const places = () => factories.filter(f => !f.dead).concat(marks);
    // este la teritoriu vreun NPC din facțiunea care îl deține?
    const defended = (n, t) => {
        const type = { comun: 'boykisser', hetes: 'hetes', verde: 'boss', capital: 'burghez' }[t.ide];
        return npcs.some(o => !o.dead && o !== n && (o.type === type || (type === 'hetes' && o.type === 'hg')) && o.employer !== n && near(o, t, 60));
    };
    const wants = (n, t) => {
        const i = t.ide || 'neutru';
        if (n.type === 'proletar') return i === 'neutru' && (crowd(n) > 1 || t.stage >= 4);
        if (n.type === 'burghez') return (t.stage === undefined || t.stage >= 4) && !(i !== 'capital' && defended(n, t)) && !(i === 'capital' && t.owner === n) && !(t.refused > Date.now());
        if (n.type === 'boss' && n.employer && i === 'capital') return false;
        return i !== ideOf(n);
    };
    function business(n) { n.deal = 180; }
    function becomeBurghez(n) {
        Object.assign(n, { type: 'burghez', name: 'Boykisser Burghez', working: false, inFactory: null, buildingFactory: null, job: null, payTimer: 15 * 60 * 60 });
    }
    function capture(n, t) {
        if (n.type === 'proletar' && crowd(n) === 1) { if (!(t.stage >= 4)) return; becomeBurghez(n); }
        if (n.type === 'burghez') {
            const i = t.ide || 'neutru';
            if (i !== 'capital' && defended(n, t)) return;
            if (defended(n, t) && Math.random() < 0.5) { t.refused = Date.now() + 60000; return; }
            t.owner = n; business(n);
        }
        t.ide = ideOf(n);
    }

    const _spawn = spawnNpc;
    spawnNpc = function (type, gx, gy) {
        if (type !== 'burghez') return _spawn(type, gx, gy);
        _spawn('proletar', gx, gy);
        becomeBurghez(npcs[npcs.length - 1]);
    };
    const hgImg = ['left', 'right', 'r-left', 'r-right'].map(x => img(`soldat-hg-${x}.png`));
    const hgStema = img('hetesian.png');
    MATERIALS.NPC_HG = { id: 34, name: 'Soldat HG', color: '#8b0000', category: CATEGORIES.NPC, type: 'npc_spawn' };
    BY_ID[34] = MATERIALS.NPC_HG;
    const _spawnHg = spawnNpc;
    spawnNpc = function (type, gx, gy) {
        if (type !== 'hg') return _spawnHg(type, gx, gy);
        _spawnHg('boykisser', gx, gy);
        Object.assign(npcs[npcs.length - 1], { type: 'hg', name: 'Soldat HG', hp: 220, maxHp: 220, runSpeed: 0.6, height: 22, clip: 50, burstRemaining: 50, ammo: 300, maxAmmo: 300 });
    };
    const _find = findTarget;
    findTarget = function (npc) {
        let r = _find(npc);
        if (npc.type === 'boykisser' || (npc.type === 'hetes' && npc.unpaid)) {
            for (const o of npcs) {
                if (o.dead || o.type !== 'burghez') continue;
                const d = Math.hypot(o.gx - npc.gx, o.gy - npc.gy);
                if (d < (r.target ? r.dist : Infinity) && canSee(npc, o)) r = { target: o, dist: d };
            }
        }
        return r;
    };
    const _factory = handleFactory;
    handleFactory = (npc, target, canWalk) => npc.type !== 'burghez' && _factory(npc, target, canWalk);
    let alarm = null; // proletar atacat: soldații știu unde, oricât de departe
    const _move = moveNpcHorizontal;
    moveNpcHorizontal = function (npc, dir) {
        if (npc.type === 'hetes' && npc.cover && dir === npc.cover) {
            const g = npc.bodyguard, gap = (g.gx - npc.gx) * dir;
            if (gap < 10 && Math.abs(g.gx - npc.gx) < 40) return;
        }
        if (npc.rush) npc.isRunning = true;
        _move(npc, dir);
    };
    const _update = updateNpcs;
    updateNpcs = function () {
        if (isPaused) return;
        const goTo = (n, t) => { n.wanderDir = t.gx > n.gx ? 1 : -1; n.wanderTimer = 30; };
        for (const p of npcs) {
            if (p.type !== 'proletar') continue;
            if (p.hp < p.lastHp) alarm = { gx: p.gx, gy: p.gy, ttl: 30 * 60 };
            p.lastHp = p.hp;
        }
        if (alarm && --alarm.ttl <= 0) alarm = null;
        for (const n of npcs) n.cover = 0;
        for (const n of npcs) {
            if (n.dead) continue;
            n.rush = false;
            const fighter = n.type === 'boykisser' || n.type === 'hetes' || n.type === 'hg';
            // un soldat HG stă în spatele lui Hetes Gydus și trece în față la inamic
            if (n.type === 'hg') {
                if (n.guard && n.guard.dead) n.guard = null;
                if (!n.guard) n.guard = npcs.find(h => !h.dead && h.type === 'hetes' && npcs.filter(o => !o.dead && o.guard === h && o.type === 'hg').length < 1);
                if (n.guard) {
                    const h = n.guard;
                    // inamic aproape de Hetes: sprint între ei
                    let foe = null, best = 90;
                    for (const o of npcs) {
                        if (o.dead || (o.type !== 'boss' && o.type !== 'boykisser')) continue;
                        const dist = Math.hypot(o.gx - h.gx, o.gy - h.gy);
                        if (dist < best && (canSee(h, o) || canSee(n, o))) { best = dist; foe = o; }
                    }
                    if (foe) {
                        const side = foe.gx > h.gx ? 1 : -1;
                        const x = h.gx + side * 12;
                        n.cover = h.cover = side;
                        h.bodyguard = n;
                        n.isRunning = true;
                        for (let i = 0; i < 3 && n.onGround && Math.abs(x - n.gx) > 1; i++) moveNpcHorizontal(n, x > n.gx ? 1 : -1);
                        n.facing = side;
                        n.wanderDir = 0; n.wanderTimer = 30;
                        continue;
                    }
                    const spot = { gx: h.gx + (h.memory ? Math.sign(h.memory.gx - h.gx) || h.facing : -h.facing) * 14 };
                    const d = Math.abs(spot.gx - n.gx);
                    if (d > 2) {
                        goTo(n, spot); n.rush = d > 20;
                        // cu țintă, "wander" nu rulează, deci îl mutăm aici
                        if (n.aiming && n.onGround) moveNpcHorizontal(n, n.wanderDir);
                    }
                    else { n.wanderDir = 0; n.wanderTimer = 30; n.facing = h.facing; }
                    continue;
                }
            }
            if (n.type === 'proletar') {
                const c = places().filter(t => (t.ide === 'capital' || t.ide === 'comun') && near(n, t, 120)).sort((a, b) => Math.abs(a.gx - n.gx) - Math.abs(b.gx - n.gx))[0];
                if (c) n.ide = c.ide;
            }
            const t = places().filter(t => (fighter ? Math.abs(t.gx - n.gx) <= 500 && Math.abs(t.gy - n.gy) <= 80 : near(n, t, 150)) && wants(n, t)).sort((a, b) => (n.type === 'burghez' ? (a.stage === undefined) - (b.stage === undefined) : 0) || Math.abs(a.gx - n.gx) - Math.abs(b.gx - n.gx))[0];
            if (n.type === 'boykisser' && alarm && Math.abs(alarm.gx - n.gx) > 20) { goTo(n, alarm); n.rush = true; }
            else if (t) { if (Math.abs(t.gx - n.gx) <= 4) capture(n, t); else { goTo(n, t); n.rush = fighter; } }
            if (n.type !== 'burghez') continue;
            if (n.deal > 0) n.deal--;
            const owned = places().filter(f => f.ide === 'capital' && f.owner === n);
            const workers = npcs.filter(o => !o.dead && o.type === 'proletar');
            // pune proletarii la muncă
            for (const p of workers) {
                const f = owned.find(f => f.stage !== undefined && near(p, f, 120));
                if (f && !p.inFactory && !p.job && !p.buildingFactory) p.buildingFactory = f;
            }
            if (--n.payTimer <= 0) {
                n.payTimer = 15 * 60 * 60;
                if (workers.length) { business(n); showToast('Burghezul și-a plătit proletarii', '#b8860b'); }
            }
            const boss = npcs.find(o => !o.dead && o.type === 'boss' && near(o, n, 100) && (!o.employer || o.employer.dead || o.employer === n));
            if (boss) {
                if (boss.employer !== n) { boss.employer = n; business(n); showToast('Bossu Verde a fost angajat ca gardă', '#2ecc71'); }
                if (Math.abs(boss.gx - n.gx) > 25) goTo(boss, n);
            }
            for (const h of npcs) {
                if (h.dead || h.type !== 'hetes' || !near(h, n, 60)) continue;
                if (h.bribe > 0) { h.bribe--; continue; }
                // la prima întâlnire plătește; apoi doar dacă mai are fabrică sau proletari
                if (!h.paidOnce || owned.length || workers.length) {
                    h.paidOnce = true; h.unpaid = false; h.bribe = 2 * 60 * 60;
                    business(n); showToast('Burghezul îl plătește pe Hetes Gydus (2 min)', '#b8860b');
                } else h.unpaid = true;
            }
        }
        _update();
    };
    const _drawNpc = drawNpc;
    drawNpc = function (n) {
        const px = (n.gx - cameraX) * PIXEL_SIZE, py = (n.gy - cameraY) * PIXEL_SIZE;
        if (n.type === 'hg') {
            const s = 22 * PIXEL_SIZE, i = hgImg[(n.aiming && n.burstCooldown > 0 ? 2 : 0) + (n.facing === -1 ? 0 : 1)];
            ctx.globalAlpha = n.inFactory ? 0.3 : 1;
            if (i.complete && i.naturalWidth) ctx.drawImage(i, px - s / 2, py - s, s, s);
            else { ctx.fillStyle = '#8b0000'; ctx.fillRect(px - 10, py - 40, 20, 40); }
            drawHpBar(n, px, py - s - 8, 50);
            drawAmmoBar(n, px, py - s - 14);
            ctx.globalAlpha = 1;
            if (showNpcIde && hgStema.complete && hgStema.naturalWidth) ctx.drawImage(hgStema, px - 11, py - (n.height + 8) * PIXEL_SIZE - 11, 22, 22);
            return;
        }
        if (n.type !== 'burghez') _drawNpc(n);
        else {
            ctx.globalAlpha = 1;
            const s = 16 * PIXEL_SIZE, i = bImg[(n.deal > 0 ? 2 : 0) + (n.facing === -1 ? 0 : 1)];
            if (i.complete && i.naturalWidth) ctx.drawImage(i, px - s / 2, py - s, s, s);
            else { ctx.fillStyle = '#d4af37'; ctx.fillRect(px - 10, py - 40, 20, 40); }
            drawHpBar(n, px, py - s - 8, 50);
        }
        if (showNpcIde) drawIde(ideOf(n), px, py - (n.height + 8) * PIXEL_SIZE);
    };
    function drawIde(key, x, y) {
        const i = IDE[key].img;
        ctx.globalAlpha = 1;
        if (i.complete && i.naturalWidth) { const z = key === 'hetes' ? 44 : 30; ctx.drawImage(i, x - z / 2, y - z / 2, z, z); }
        else { ctx.fillStyle = '#fff'; ctx.font = 'bold 9px Arial'; ctx.textAlign = 'center'; ctx.fillText(IDE[key][1], x, y); }
    }
    const _draw = drawSandbox;
    drawSandbox = function () {
        _draw();
        if (showTerr) for (const t of places()) drawIde(t.ide || 'neutru', (t.gx - cameraX) * PIXEL_SIZE, (t.gy - (t.stage === undefined ? 4 : 28) - cameraY) * PIXEL_SIZE);
    };
    const _brush = applyBrush;
    applyBrush = function (gx, gy) {
        const id = currentMaterial.id;
        if (id !== 32 && id !== 33 && id !== 34) return _brush(gx, gy);
        isMouseDown = false;
        if (id === 34) return spawnNpc('hg', gx, gy);
        if (id === 32) return spawnNpc('burghez', gx, gy);
        while (gy > 0 && isSolidCell(gx, gy)) gy--;
        while (gy < GRID_HEIGHT - 1 && !isSolidCell(gx, gy + 1)) gy++;
        if (marks.some(m => Math.hypot(m.gx - gx, m.gy - gy) < 25)) return showToast('Prea aproape de alt simbol (minim 25)', '#c0392b');
        marks.push({ gx, gy, ide: 'neutru' });
    };
    const _load = loadFromData;
    loadFromData = function (parsed) {
        _load(parsed);
        const off = GRID_HEIGHT - parsed.data.length;
        marks = (parsed.markers || []).map(m => ({ ...m, gy: m.gy + off }));
        (parsed.factories || []).forEach(s => { const f = factories.find(f => f.gx === Math.floor(s.gx)); if (f) f.ide = s.ide; });
    };
    const _ui = createSandboxUI;
    createSandboxUI = function () {
        _ui();
        const box = document.createElement('div');
        box.style.cssText = 'margin-top:8px;padding:8px;border:2px solid #ea2027;border-radius:6px;background:#15151b;color:#fff;font:15px Arial;flex:1 0 340px;display:flex;flex-direction:column;gap:4px;min-height:0;';
        box.innerHTML = '<b>Ideologii</b><label style="display:block"><input type="checkbox" id="ide-npc"> Afișare Ideologică</label><label style="display:block"><input type="checkbox" id="ide-terr"> Afișare Teritorio-Ideologică</label><div id="ide-list"></div><div id="ide-info" style="flex:1;min-height:0;overflow-y:auto"></div>';
        const panel = document.getElementById('sandbox-ui');
        panel.style.height = panel.style.maxHeight = 'calc(100vh - 20px)';
        panel.appendChild(box);
        const npcBox = box.querySelector('#ide-npc'), terrBox = box.querySelector('#ide-terr');
        npcBox.checked = showNpcIde; terrBox.checked = showTerr;
        npcBox.onchange = () => { showNpcIde = npcBox.checked; };
        terrBox.onchange = () => { showTerr = terrBox.checked; };
        const pic = (f, s) => `<img src="${f}.png" alt="" style="width:${s}px;height:${s}px;object-fit:contain">`;
        for (const d of Object.values(IDE)) {
            const b = document.createElement('button');
            b.title = d[1]; b.style.padding = '1px';
            b.innerHTML = pic(d[0], 26);
            b.onclick = () => {
                box.querySelector('#ide-info').innerHTML = `<h4>${d[1]}</h4>${pic(d[0], d[0] === 'hetesian-master' ? 150 : 110)}${d[0] === 'hetesian-master' ? `<figure style="margin:8px 0">${pic('hetesian', 95)}<figcaption>Stema Hetes Gruppe</figcaption></figure>` : ''}${d[2] ? `<p><b>Sub Ideologii:</b><br>${d[2]}</p>` : ''}` + d[3].map(x => `<p>${x}</p>`).join('');
            };
            box.querySelector('#ide-list').appendChild(b);
        }
    };
})();