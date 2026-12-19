// sandbox.js - Modul Sandbox (Pixel Physics / Soviet Edition V2 + Ultramarin Naukograd BGM)
// + Explozii roșu-portocalii + NPC Hetes Gydus + Bossu Verde + Boykisser Soldat Sovietic
// + Gravitație NPC + Sunete non-întrerupte + NPC înoată + Aliniere corectă
// + Step-up / Step-down / Săritură / Împingere din material turnat peste NPC
// + Line-of-sight: NPC-urile NU trag prin ziduri / Stalinium
// + PAUZĂ oprește și NPC-urile
// + Patrulare (wander) când nu au inamic — FĂRĂ tremur
// + Alergare când urmărește/se retrage, mers normal când patrulează
// + Proiectile pornesc de la nivelul pieptului (nu de la picioare)
// + Boykisser: rafală 30 gloanțe, cooldown 0.2s, reload 3s
// + Boykisser ține distanță, păstrează facing spre inamic când se retrage
// + Ammo Box (5 luări apoi dispare)
// + Priorități de target: Gydus→Boykisser, Boss→Gydus, Boykisser→Gydus
// + Norii (FURTUNA) durează ~2.5 minute
// + gy = poziția PICIOARELOR (integer) — FĂRĂ tremur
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
    const imgHetesFront = new Image();
    imgHetesFront.src = 'hetes-front.png';
    const imgHetesLaser = new Image();
    imgHetesLaser.src = 'laser-mad-gydus.png';
    const imgBossLeft = new Image();
    imgBossLeft.src = 'boss_left.png';
    const imgBossRight = new Image();
    imgBossRight.src = 'boss_right.png';

    const imgBoyLeft = new Image();
    imgBoyLeft.src = 'boykisser-soviet-soldier-left.png';
    const imgBoyRight = new Image();
    imgBoyRight.src = 'boykisser-soviet-soldier-right.png';
    const imgBoyAkLeft = new Image();
    imgBoyAkLeft.src = 'boykisser-soviet-soldier-ak-left.png';
    const imgBoyAkRight = new Image();
    imgBoyAkRight.src = 'boykisser-soviet-soldier-ak-right.png';

    const imgAmmo = new Image();
    imgAmmo.src = 'ammo.png';

    const GRID_WIDTH = 256;
    const GRID_HEIGHT = 144;
    const PIXEL_SIZE = 5;

    const CATEGORIES = {
        SOLIDS: "Solide & Structuri",
        LIQUIDS: "Lichide",
        GASES: "Gaze",
        FIRE_ENERGY: "Foc & Energie",
        SOVIET: "URSS / Comunism Sovietic",
        TOOLS: "Unelte",
        NPC: "NPC / Inamici"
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
        GULAG:      { id: 15, name: "Gulag", color: "#2f3640", category: CATEGORIES.SOVIET, type: "solid_fixed" },
        VODKA:      { id: 16, name: "Vodka", color: "#dcdde1", category: CATEGORIES.SOVIET, type: "liquid", flammable: true },
        CARTOF:     { id: 17, name: "Cartof", color: "#a06932", category: CATEGORIES.SOVIET, type: "sand", flammable: true },
        STEAG_R:    { id: 18, name: "Steag Roșu", color: "#ea2027", category: CATEGORIES.SOVIET, type: "solid_fixed", flammable: true },

        LASER:      { id: 19, name: "Laser Mega-Tăietor", color: "#00cec9", category: CATEGORIES.TOOLS, type: "tool_beam" },
        FULGER:     { id: 20, name: "Fulger", color: "#ffeaa7", category: CATEGORIES.FIRE_ENERGY, type: "tool_beam" },

        NPC_HETES:  { id: 22, name: "Hetes Gydus", color: "#ff6b6b", category: CATEGORIES.NPC, type: "npc_spawn" },
        NPC_BOSS:   { id: 23, name: "Bossu Verde", color: "#2ecc71", category: CATEGORIES.NPC, type: "npc_spawn" },
        NPC_BOY:    { id: 24, name: "Boykisser Soldat", color: "#f368e0", category: CATEGORIES.NPC, type: "npc_spawn" },
        AMMO_BOX:   { id: 25, name: "Ammo Box", color: "#f39c12", category: CATEGORIES.NPC, type: "ammo_spawn" }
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

    // Verifică celula la (gx, gy) — coordonate în celule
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
            if (t * dist < skipStart) continue;
            if ((1 - t) * dist < skipEnd) continue;
            const x = x0 + dx * t;
            const y = y0 + dy * t;
            const ix = Math.floor(x);
            const iy = Math.floor(y);
            if (ix < 0 || ix >= GRID_WIDTH || iy < 0 || iy >= GRID_HEIGHT) continue;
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
    function triggerExplosion(gx, gy, radius, damageNpcs = true) {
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
    // gy = poziția PICIOARELOR (integer). Corpul se întinde de la gy-size la gy.
    function spawnNpc(type, gx, gy) {
        let sx = Math.floor(gx);
        let sy = Math.floor(gy);

        // Caută în sus dacă e în solid
        let tries = 0;
        while (isSolidCell(sx, sy) && sy > 0 && tries < 200) {
            sy--;
            tries++;
        }

        // Coboară până găsește sol (picioarele pe sol)
        while (sy < GRID_HEIGHT - 1 && !isSolidCell(sx, sy + 1)) {
            sy++;
        }
        // Acum sy + 1 e solid, deci sy e ultima celulă liberă = poziția picioarelor
        // Dar picioarele trebuie să atingă solul, deci gy = sy + 1 (marginea de sus a solului)

        if (type === 'hetes') {
            npcs.push({
                type: 'hetes',
                name: 'Hetes Gydus',
                gx: sx, gy: sy,
                hp: 150, maxHp: 150,
                facing: 1,
                state: 'idle',
                attackCooldown: 0,
                attackTimer: 0,
                hitFlash: 0,
                speed: 0.25,
                runSpeed: 0.55,
                isRunning: false,
                dead: false,
                laserEyes: false,
                laserTargetX: 0, laserTargetY: 0,
                laserDuration: 0,
                bobPhase: Math.random() * Math.PI * 2,
                vyVel: 0,
                onGround: false,
                inWater: false,
                gravity: 0.15,
                jumpCooldown: 0,
                stepCooldown: 0,
                stepUpMax: 6,
                unstickTimer: 0,
                stuckTimer: 0,
                wanderDir: Math.random() < 0.5 ? -1 : 1,
                wanderTimer: 60 + (Math.random() * 120 | 0),
                meleeCooldown: 0,
                meleeDamage: 8,
                moving: false,
                height: 16
            });
        } else if (type === 'boss') {
            npcs.push({
                type: 'boss',
                name: 'Bossu Verde',
                gx: sx, gy: sy,
                hp: 400, maxHp: 400,
                facing: 1,
                state: 'idle',
                attackCooldown: 60,
                attackTimer: 0,
                hitFlash: 0,
                speed: 0.15,
                runSpeed: 0.4,
                isRunning: false,
                dead: false,
                bossMode: 'rocket',
                bossModeTimer: 120,
                swordSwing: 0,
                swordCooldown: 0,
                bobPhase: Math.random() * Math.PI * 2,
                vyVel: 0,
                onGround: false,
                inWater: false,
                gravity: 0.15,
                jumpCooldown: 0,
                stepCooldown: 0,
                stepUpMax: 7,
                unstickTimer: 0,
                stuckTimer: 0,
                wanderDir: Math.random() < 0.5 ? -1 : 1,
                wanderTimer: 80 + (Math.random() * 140 | 0),
                moving: false,
                height: 22
            });
        } else if (type === 'boykisser') {
            npcs.push({
                type: 'boykisser',
                name: 'Boykisser Soldat',
                gx: sx, gy: sy,
                hp: 120, maxHp: 120,
                facing: 1,
                moveDir: 0,
                state: 'idle',
                attackCooldown: 0,
                attackTimer: 0,
                hitFlash: 0,
                speed: 0.25,
                runSpeed: 0.5,
                isRunning: false,
                dead: false,
                bobPhase: Math.random() * Math.PI * 2,
                vyVel: 0,
                onGround: false,
                inWater: false,
                gravity: 0.15,
                jumpCooldown: 0,
                stepCooldown: 0,
                stepUpMax: 6,
                unstickTimer: 0,
                stuckTimer: 0,
                ammo: 270,
                maxAmmo: 270,
                burstRemaining: 30,
                burstCooldown: 0,
                reloadTimer: 0,
                ammoBoxCooldown: 0,
                aiming: false,
                meowTimer: 200 + (Math.random() * 400 | 0),
                meowHurtCooldown: 0,
                wanderDir: Math.random() < 0.5 ? -1 : 1,
                wanderTimer: 60 + (Math.random() * 120 | 0),
                meleeCooldown: 0,
                meleeDamage: 10,
                moving: false,
                height: 16
            });
        }
    }

    // ========== AMMO BOX ==========
    function spawnAmmoBox(gx, gy) {
        let sx = Math.floor(gx);
        let sy = Math.floor(gy);
        let tries = 0;
        while (isSolidCell(sx, sy) && sy > 0 && tries < 200) {
            sy--;
            tries++;
        }
        while (sy < GRID_HEIGHT - 1 && !isSolidCell(sx, sy + 1)) {
            sy++;
        }
        ammoBoxes.push({
            gx: sx, gy: sy,
            remaining: 5,
            bobPhase: Math.random() * Math.PI * 2,
            dead: false
        });
    }

    // ========== UNSTICK ==========
    // gy = picioare. Verifică dacă picioarele sau corpul sunt în solid.
    function unstickNpcFromSolid(npc) {
        // Dacă picioarele sunt în solid SAU corpul e în solid
        if (!isSolidCell(npc.gx, npc.gy) && !isSolidCell(npc.gx, npc.gy - 1)) {
            return false;
        }
        // Caută în sus
        let newY = npc.gy;
        let found = false;
        for (let i = 0; i < 64; i++) {
            newY -= 1;
            if (newY < 1) break;
            if (!isSolidCell(npc.gx, newY) && !isSolidCell(npc.gx, newY - 1)) {
                found = true;
                break;
            }
        }
        if (found) {
            npc.gy = newY;
            npc.vyVel = 0;
            npc.unstickTimer = 2;
            return true;
        }
        // Caută lateral
        for (let dist = 1; dist <= 16; dist++) {
            for (const dir of [-1, 1]) {
                const nx = npc.gx + dir * dist;
                if (nx < 0 || nx >= GRID_WIDTH) continue;
                if (!isSolidCell(nx, npc.gy) && !isSolidCell(nx, npc.gy - 1)) {
                    npc.gx = nx;
                    npc.vyVel = 0;
                    npc.unstickTimer = 2;
                    return true;
                }
            }
        }
        return false;
    }

    // Step-up: caută înălțimea la care poate urca
    // gy = picioare. Verifică dacă la (gx+dir, gy-1) e solid (obstacol)
    function tryStepUp(npc, dir) {
        const maxUp = npc.stepUpMax;
        const checkX = npc.gx + dir;
        // Dacă în față e liber la nivelul picioarelor, nu e nevoie de step-up
        if (!isSolidCell(checkX, npc.gy - 1) && !isSolidCell(checkX, npc.gy - 2)) return 0;

        // Caută prima poziție liberă deasupra
        for (let up = 1; up <= maxUp; up++) {
            const testY = npc.gy - up;
            if (testY < 1) return null;
            // Poziția de destinație: (checkX, testY) liber ȘI (checkX, testY - 1) liber
            if (!isSolidCell(checkX, testY) && !isSolidCell(checkX, testY - 1)) {
                // Verifică dacă are sol dedesubt (la testY + 1 sau mai jos)
                let hasFloor = false;
                for (let d = 1; d <= 3; d++) {
                    if (isSolidCell(checkX, testY + d)) { hasFloor = true; break; }
                }
                if (hasFloor) {
                    return up;
                }
            }
        }
        return null;
    }

    function canJumpOver(npc, dir) {
        // Verifică spațiu liber deasupra capului
        for (let h = 1; h <= 4; h++) {
            if (isSolidCell(npc.gx, npc.gy - h)) return false;
        }
        // Verifică dacă în față e loc de aterizare
        for (let dist = 1; dist <= 3; dist++) {
            const checkX = npc.gx + dir * dist;
            if (!isSolidCell(checkX, npc.gy - 1) && !isSolidCell(checkX, npc.gy - 2)) {
                return true;
            }
        }
        return false;
    }

    // ========== TARGET LOGIC ==========
    function findTarget(npc) {
        const enemiesOf = {
            hetes: ['boykisser'],
            boss: ['hetes'],
            boykisser: ['hetes']
        };
        const preferTypes = enemiesOf[npc.type] || [];

        let best = null;
        let bestDist = Infinity;

        for (const other of npcs) {
            if (other === npc || other.dead) continue;
            if (other.type === npc.type) continue;
            if (preferTypes.length > 0 && !preferTypes.includes(other.type)) continue;
            const d = Math.sqrt((other.gx - npc.gx) ** 2 + (other.gy - npc.gy) ** 2);
            if (d < bestDist) { bestDist = d; best = other; }
        }

        if (!best && preferTypes.length > 0) {
            for (const other of npcs) {
                if (other === npc || other.dead) continue;
                if (other.type === npc.type) continue;
                const d = Math.sqrt((other.gx - npc.gx) ** 2 + (other.gy - npc.gy) ** 2);
                if (d < bestDist) { bestDist = d; best = other; }
            }
        }

        return { target: best, dist: bestDist };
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

            if (npc.unstickTimer <= 0) {
                unstickNpcFromSolid(npc);
            }

            // gy = poziția PICIOARELOR
            // onGround = celula de sub picioare e solidă
            npc.onGround = isSolidCell(npc.gx, npc.gy + 1);
            npc.inWater = isWaterCell(npc.gx, npc.gy - 1) || isWaterCell(npc.gx, npc.gy);

            // ===== GRAVITAȚIE / ÎNOT =====
            if (npc.inWater) {
                npc.vyVel *= 0.8;
                if (npc.vyVel > 0.3) npc.vyVel = 0.3;
                if (npc.vyVel < -0.3) npc.vyVel = -0.3;
                if (isWaterCell(npc.gx, npc.gy - 2) && Math.random() < 0.05) {
                    npc.vyVel = -0.15;
                }
                // Înot: mișcare verticală lină, dar gy rămâne integer când iese din apă
                const newY = npc.gy + npc.vyVel;
                if (npc.vyVel < 0) {
                    // Urcă — verifică dacă poate
                    if (!isSolidCell(npc.gx, newY) && !isSolidCell(npc.gx, newY - 1)) {
                        npc.gy = newY;
                    } else {
                        npc.vyVel = 0;
                    }
                } else {
                    // Coboară — verifică dacă poate
                    if (!isSolidCell(npc.gx, newY + 1)) {
                        npc.gy = newY;
                    } else {
                        npc.vyVel = 0;
                    }
                }
            } else if (!npc.onGround) {
                // CADE — gravitație
                npc.vyVel += npc.gravity;
                if (npc.vyVel > 1.0) npc.vyVel = 1.0;
                const newY = npc.gy + npc.vyVel;
                if (!isSolidCell(npc.gx, newY + 1)) {
                    npc.gy = newY;
                } else {
                    // Aterizează — fixează gy la integer
                    npc.gy = Math.floor(npc.gy) + 1;
                    // Verifică dacă picioarele sunt pe sol
                    if (isSolidCell(npc.gx, npc.gy)) {
                        npc.gy = Math.floor(npc.gy);
                    }
                    npc.vyVel = 0;
                    npc.onGround = true;
                }
            } else {
                // Pe sol — gy rămâne integer!
                npc.vyVel = 0;
                npc.gy = Math.round(npc.gy);
            }

            // ===== TARGET =====
            const { target, dist: targetDist } = findTarget(npc);

            // ===== MIȘCARE =====
            const canWalk = npc.onGround || npc.inWater;
            npc.moving = false;
            npc.isRunning = false;

            if (target && canWalk) {
                if (npc.type === 'boykisser' && npc.ammo > 0) {
                    const dx = target.gx - npc.gx;
                    const absDx = Math.abs(dx);

                    npc.facing = dx > 0 ? 1 : -1;

                    if (absDx < 25) {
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
                } else {
                    const dx = target.gx - npc.gx;
                    if (Math.abs(dx) > 3) {
                        npc.facing = dx > 0 ? 1 : -1;
                        npc.moveDir = npc.facing;
                        npc.isRunning = true;
                        moveNpcHorizontal(npc, npc.facing);
                    }
                }
            } else if (!target && canWalk) {
                // Wander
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
            } else if (target && !canWalk) {
                const dx = target.gx - npc.gx;
                if (Math.abs(dx) > 1) npc.facing = dx > 0 ? 1 : -1;
            }

            // ===== BOYKISSER =====
            if (npc.type === 'boykisser') {
                updateBoykisser(npc, target, targetDist);
            }

            // ===== HETES GYDUS =====
            if (npc.type === 'hetes') {
                updateHetes(npc, target, targetDist);
            }

            // ===== BOSSU VERDE =====
            if (npc.type === 'boss') {
                updateBoss(npc, target, targetDist);
            }
        }

        npcs = npcs.filter(n => !n.dead);
        ammoBoxes = ammoBoxes.filter(b => !b.dead);
    }

    // Mișcare orizontală — gy rămâne integer, FĂRĂ tremur
    function moveNpcHorizontal(npc, dir) {
        const speed = npc.isRunning ? npc.runSpeed : npc.speed;
        const stepX = dir * speed;
        const newX = npc.gx + stepX;

        // Verifică dacă poziția nouă e liberă (corpul + picioarele)
        // Corpul: (newX, gy - 1). Picioarele: (newX, gy)
        const bodyFree = !isSolidCell(newX, npc.gy - 1);
        const footFree = !isSolidCell(newX, npc.gy);

        if (bodyFree && footFree) {
            npc.gx = newX;
            npc.moving = true;

            // Step-down: dacă nu mai are sol sub picioare
            if (!isSolidCell(newX, npc.gy + 1)) {
                let drop = 0;
                for (let d = 1; d <= 4; d++) {
                    if (isSolidCell(newX, npc.gy + 1 + d)) { drop = d; break; }
                }
                if (drop > 0) {
                    npc.gy += drop;
                }
            }
            npc.stuckTimer = 0;
        } else {
            // Blocat — încearcă step-up
            if (npc.stepCooldown <= 0 && !npc.inWater) {
                const up = tryStepUp(npc, dir);
                if (up !== null && up > 0) {
                    npc.gx += dir * 0.5;
                    npc.gy -= up;
                    npc.stepCooldown = 6;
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
            playSound(sndMeow2);
            npc.meowTimer = 400 + (Math.random() * 600 | 0);
        } else if (npc.meowTimer <= 0) {
            npc.meowTimer = 600 + (Math.random() * 600 | 0);
        }

        if (target) {
            npc.aiming = true;
        } else {
            npc.aiming = false;
            return;
        }

        // AMMO
        if (npc.ammo <= 0 && npc.burstRemaining <= 0) {
            let nearestBox = null;
            let nearestDist = Infinity;
            for (const box of ammoBoxes) {
                if (box.dead || box.remaining <= 0) continue;
                const d = Math.sqrt((box.gx - npc.gx) ** 2 + (box.gy - npc.gy) ** 2);
                if (d < nearestDist) { nearestDist = d; nearestBox = box; }
            }

            if (nearestBox && nearestDist < 8 && npc.ammoBoxCooldown <= 0) {
                npc.ammo = npc.maxAmmo;
                npc.burstRemaining = npc.maxAmmo;
                nearestBox.remaining--;
                npc.ammoBoxCooldown = 90;
                if (nearestBox.remaining <= 0) {
                    nearestBox.dead = true;
                }
                return;
            } else if (nearestBox && nearestDist >= 8) {
                const dx = nearestBox.gx - npc.gx;
                if (Math.abs(dx) > 1) {
                    npc.facing = dx > 0 ? 1 : -1;
                    npc.moveDir = npc.facing;
                    npc.isRunning = true;
                    if (npc.onGround || npc.inWater) {
                        moveNpcHorizontal(npc, npc.facing);
                    }
                }
                return;
            }
        }

        if (npc.reloadTimer > 0) return;

        if (npc.burstRemaining <= 0) {
            if (npc.ammo > 0) {
                npc.reloadTimer = 180;
                npc.burstRemaining = Math.min(30, npc.ammo);
            }
            return;
        }

        const hasLos = hasLineOfSight(npc.gx, npc.gy - 0.5, target.gx, target.gy - 0.5);

        if (npc.ammo > 0 && hasLos && targetDist < 90) {
            if (npc.burstCooldown <= 0) {
                const ddx = target.gx - npc.gx;
                const ddy = (target.gy - 0.5) - (npc.gy - 0.5);
                const len = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
                // Proiectil de la nivelul pieptului (gy - 0.5)
                projectiles.push({
                    x: npc.gx,
                    y: npc.gy - 0.5,
                    vx: (ddx / len) * 2.2,
                    vy: (ddy / len) * 2.2,
                    life: 60,
                    owner: npc,
                    damage: 12,
                    color: '#f39c12'
                });
                npc.ammo--;
                npc.burstRemaining--;
                npc.burstCooldown = 12;
                playSoundOverlap(sndGun);

                if (npc.burstRemaining <= 0) {
                    npc.reloadTimer = 180;
                }
            }
        } else if (npc.ammo <= 0 && targetDist < 3 && npc.meleeCooldown <= 0) {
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
                const stillHasLos = target && !target.dead &&
                    hasLineOfSight(npc.gx, npc.gy - 0.5, target.gx, target.gy - 0.5);
                if (npc.laserDuration <= 0 || !stillHasLos) {
                    npc.laserEyes = false;
                    npc.state = 'idle';
                    npc.attackCooldown = 90;
                } else {
                    npc.laserTargetX = target.gx;
                    npc.laserTargetY = target.gy - 0.5;
                    applyLaserDamageNpcOnly(npc.gx, npc.gy - 0.5, npc.laserTargetX, npc.laserTargetY, npc);
                }
            }
        } else if (npc.attackCooldown <= 0 && target && targetDist < 60) {
            if (hasLineOfSight(npc.gx, npc.gy - 0.5, target.gx, target.gy - 0.5)) {
                npc.state = 'attack';
                npc.laserEyes = true;
                npc.laserDuration = 40;
                npc.laserTargetX = target.gx;
                npc.laserTargetY = target.gy - 0.5;
                npc.attackTimer = 40;

                if (target.type === 'boykisser') {
                    playSound(sndGydusBark);
                } else {
                    playSound(sndLaserEyes);
                }

                laserBeams.push({
                    fromX: npc.gx,
                    fromY: npc.gy - 0.5,
                    toX: target.gx,
                    toY: target.gy - 0.5,
                    age: 0, maxAge: 40,
                    owner: npc,
                    width: 2,
                    color: '#ff0000'
                });
            }
        }

        if (target && targetDist < 2.5 && npc.meleeCooldown <= 0) {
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
                if (other.type === npc.type) continue;
                const d = Math.sqrt((other.gx - swingX) ** 2 + ((other.gy - 0.5) - swingY) ** 2);
                if (d < 3) {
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
            if (hasLineOfSight(npc.gx, npc.gy - 0.5, target.gx, target.gy - 0.5)) {
                const dx = target.gx - npc.gx;
                const dy = (target.gy - 0.5) - (npc.gy - 0.5);
                const len = Math.sqrt(dx * dx + dy * dy) || 1;
                projectiles.push({
                    x: npc.gx,
                    y: npc.gy - 0.5,
                    vx: (dx / len) * 1.2,
                    vy: (dy / len) * 1.2,
                    life: 120,
                    owner: npc,
                    damage: 25,
                    color: '#ff6b00'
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
            const cid = grid[y][x].id;
            if (cid !== 0) {
                const mat = BY_ID[cid];
                if (mat && (mat.type === 'solid_fixed' || mat.type === 'sand' || mat.type === 'indestructible')) {
                    break;
                }
            }
            for (const other of npcs) {
                if (other === null || other.dead) continue;
                if (other === owner) continue;
                if (other.type === owner.type) continue;
                const d = Math.sqrt((other.gx - x) ** 2 + ((other.gy - 0.5) - y) ** 2);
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
            p.x += p.vx;
            p.y += p.vy;
            p.life--;

            const ix = Math.floor(p.x), iy = Math.floor(p.y);
            if (ix < 0 || ix >= GRID_WIDTH || iy < 0 || iy >= GRID_HEIGHT) {
                p.life = 0;
                continue;
            }
            const cell = grid[iy][ix];
            if (cell.id !== 0 && cell.id !== MATERIALS.APA.id && cell.id !== MATERIALS.ABUR.id && cell.id !== MATERIALS.PLOAIE.id) {
                if (cell.id === MATERIALS.STALINIUM.id) {
                    p.life = 0;
                    continue;
                }
                if (p.color === '#f39c12') {
                    p.life = 0;
                    continue;
                }
                triggerExplosion(ix, iy, 8, true);
                p.life = 0;
                continue;
            }

            for (const npc of npcs) {
                if (npc.dead) continue;
                if (p.owner === npc) continue;
                if (p.owner && npc.type === p.owner.type) continue;
                // Corpul NPC-ului: centrat la (gx, gy - 0.5) — nivelul pieptului
                const d = Math.sqrt((npc.gx - p.x) ** 2 + ((npc.gy - 0.5) - p.y) ** 2);
                if (d < 3) {
                    if (p.damage) {
                        npc.hp -= p.damage;
                        npc.hitFlash = 8;
                        onNpcDamaged(npc);
                        if (npc.hp <= 0) npc.dead = true;
                    } else {
                        triggerExplosion(ix, iy, 8, true);
                    }
                    p.life = 0;
                    break;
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
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.05;
            p.vx *= 0.97;
            p.life--;
        }
        particles = particles.filter(p => p.life > 0);

        for (const b of laserBeams) b.age++;
        laserBeams = laserBeams.filter(b => b.age < b.maxAge);

        for (const box of ammoBoxes) {
            box.bobPhase += 0.1;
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
                }

                else if (cell.id === MATERIALS.APA.id || cell.id === MATERIALS.ULEI.id || cell.id === MATERIALS.VODKA.id) {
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
                }

                else if (cell.id === MATERIALS.ABUR.id) {
                    let newLife = cell.life - 1;
                    if (newLife <= 0) {
                        nextGrid[y][x] = EMPTY_CELL();
                    } else if (y - 1 >= 0 && nextGrid[y - 1][x].id === 0) {
                        nextGrid[y - 1][x] = { id: cell.id, life: newLife, color: cell.color };
                        nextGrid[y][x] = EMPTY_CELL();
                    } else {
                        nextGrid[y][x].life = newLife;
                    }
                }

                else if (cell.id === MATERIALS.FOC.id) {
                    let newLife = cell.life - 1;

                    if (newLife <= 0) {
                        nextGrid[y][x] = EMPTY_CELL();
                        continue;
                    }

                    const aboveId = y - 1 >= 0 ? grid[y - 1][x].id : 0;
                    const aboveMat = BY_ID[aboveId];
                    const blockedAbove = aboveMat
                        && aboveId !== 0
                        && !aboveMat.flammable
                        && aboveId !== MATERIALS.STALINIUM.id
                        && aboveId !== MATERIALS.FOC.id;

                    if (blockedAbove && Math.random() < 0.3) {
                        nextGrid[y][x] = EMPTY_CELL();
                        continue;
                    }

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
                }

                else if (cell.id === MATERIALS.FURTUNA.id) {
                    let newLife = cell.life - 1;

                    if (newLife <= 0) {
                        nextGrid[y][x] = EMPTY_CELL();
                        continue;
                    }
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
                            if (t === MATERIALS.METAL.id || t === MATERIALS.GULAG.id) {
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
                }

                else if (cell.id === MATERIALS.PLOAIE.id) {
                    let newLife = cell.life - 1;

                    if (newLife <= 0) {
                        nextGrid[y][x] = EMPTY_CELL();
                        continue;
                    }

                    if (y + 1 >= GRID_HEIGHT) {
                        nextGrid[y][x] = EMPTY_CELL();
                        continue;
                    }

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
                        if (Math.random() < 0.3) {
                            nextGrid[y][x] = EMPTY_CELL();
                        } else {
                            nextGrid[y][x].life = newLife;
                        }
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
                    if (targetId === MATERIALS.METAL.id || targetId === MATERIALS.GULAG.id) {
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

        for (let y = 0; y < GRID_HEIGHT; y++) {
            for (let x = 0; x < GRID_WIDTH; x++) {
                let cell = grid[y][x];
                if (cell.id !== 0) {
                    const mat = BY_ID[cell.id];
                    if (mat) {
                        let color = cell.color || mat.color;
                        if (mat.dynamicColor) color = mat.color;
                        if (mat.id === MATERIALS.FOC.id) {
                            color = Math.random() < 0.5 ? "#ff4757" : "#ffa502";
                        }
                        if (mat.id === MATERIALS.PLOAIE.id) {
                            color = Math.random() < 0.5 ? "#a8d8ea" : "#7fb8d4";
                        }
                        if (mat.id === MATERIALS.FURTUNA.id) {
                            const lifeRatio = Math.max(0, Math.min(1, cell.life / 9000));
                            ctx.globalAlpha = 0.35 + 0.65 * lifeRatio;
                        }
                        ctx.fillStyle = color;
                        ctx.fillRect(x * PIXEL_SIZE, y * PIXEL_SIZE, PIXEL_SIZE, PIXEL_SIZE);
                        ctx.globalAlpha = 1;
                    }
                }
            }
        }

        for (const e of explosions) {
            const t = e.age / e.maxAge;
            const radius = e.radius * (0.4 + 0.6 * t);
            const alpha = 1 - t;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = '#ff6b00';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(e.x * PIXEL_SIZE, e.y * PIXEL_SIZE, radius * PIXEL_SIZE, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#ffea00';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(e.x * PIXEL_SIZE, e.y * PIXEL_SIZE, radius * PIXEL_SIZE * 0.6, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#fff';
            ctx.globalAlpha = alpha * 0.8;
            ctx.beginPath();
            ctx.arc(e.x * PIXEL_SIZE, e.y * PIXEL_SIZE, radius * PIXEL_SIZE * 0.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        for (const p of particles) {
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x * PIXEL_SIZE, p.y * PIXEL_SIZE, p.size * PIXEL_SIZE * 0.5, p.size * PIXEL_SIZE * 0.5);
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
            ctx.moveTo(b.fromX * PIXEL_SIZE, b.fromY * PIXEL_SIZE);
            ctx.lineTo(b.toX * PIXEL_SIZE, b.toY * PIXEL_SIZE);
            ctx.stroke();
            ctx.strokeStyle = b.color;
            ctx.lineWidth = b.width * PIXEL_SIZE * 0.25;
            ctx.beginPath();
            ctx.moveTo(b.fromX * PIXEL_SIZE, b.fromY * PIXEL_SIZE);
            ctx.lineTo(b.toX * PIXEL_SIZE, b.toY * PIXEL_SIZE);
            ctx.stroke();
            ctx.restore();
        }

        for (const p of projectiles) {
            ctx.save();
            ctx.shadowBlur = 12;
            ctx.shadowColor = p.color || '#ff6b00';
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(p.x * PIXEL_SIZE, p.y * PIXEL_SIZE, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = p.color || '#ff6b00';
            ctx.beginPath();
            ctx.arc(p.x * PIXEL_SIZE, p.y * PIXEL_SIZE, 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        for (const box of ammoBoxes) {
            const px = box.gx * PIXEL_SIZE;
            const py = (box.gy + 1) * PIXEL_SIZE;
            const size = 6 * PIXEL_SIZE;
            const bob = Math.sin(box.bobPhase) * 2;
            const drawX = px - size / 2;
            const drawY = py - size + bob;

            if (imgAmmo.complete && imgAmmo.naturalWidth > 0) {
                ctx.drawImage(imgAmmo, drawX, drawY, size, size);
            } else {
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

        for (const npc of npcs) {
            drawNpc(npc);
        }

        if (isMouseDown) {
            if (currentMaterial.id === MATERIALS.LASER.id) {
                ctx.save();
                ctx.shadowBlur = 18;
                ctx.shadowColor = '#00cec9';
                ctx.strokeStyle = '#e0ffff';
                ctx.lineWidth = (brushSize * 2 + 1) * PIXEL_SIZE;
                ctx.beginPath();
                ctx.moveTo(mouseX * PIXEL_SIZE + PIXEL_SIZE / 2, 0);
                ctx.lineTo(mouseX * PIXEL_SIZE + PIXEL_SIZE / 2, mouseY * PIXEL_SIZE);
                ctx.stroke();
                ctx.restore();
            } else if (currentMaterial.id === MATERIALS.FULGER.id) {
                ctx.save();
                ctx.shadowBlur = 12;
                ctx.shadowColor = '#ffeaa7';
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2;
                ctx.beginPath();
                let curX = mouseX * PIXEL_SIZE;
                ctx.moveTo(curX, 0);
                for (let y = 0; y <= mouseY * PIXEL_SIZE; y += 10) {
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
            currentMaterial.id !== MATERIALS.AMMO_BOX.id) {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1;
            ctx.strokeRect(
                (mouseX - brushSize) * PIXEL_SIZE,
                (mouseY - brushSize) * PIXEL_SIZE,
                (brushSize * 2 + 1) * PIXEL_SIZE,
                (brushSize * 2 + 1) * PIXEL_SIZE
            );
        }
    }

    function drawNpc(npc) {
        const px = npc.gx * PIXEL_SIZE;
        // gy = poziția PICIOARELOR — desenăm cu bottom la gy * PIXEL_SIZE
        const bottomY = npc.gy * PIXEL_SIZE;
        // Bob doar când stă pe loc (nu când se mișcă) → fără tremur
        const bob = (npc.onGround && !npc.moving) ? Math.sin(npc.bobPhase) * 1.5 : 0;

        const hitFlash = npc.hitFlash > 0;

        if (npc.type === 'hetes') {
            const img = npc.laserEyes ? imgHetesLaser : imgHetesFront;
            const size = 16 * PIXEL_SIZE;
            const drawX = px - size / 2;
            const drawY = bottomY - size + bob;

            if (img.complete && img.naturalWidth > 0) {
                ctx.save();
                if (npc.facing === -1) {
                    ctx.translate(px, 0);
                    ctx.scale(-1, 1);
                    ctx.drawImage(img, -size / 2, drawY, size, size);
                } else {
                    ctx.drawImage(img, drawX, drawY, size, size);
                }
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
                if (hitFlash) {
                    ctx.globalAlpha = 0.5;
                    ctx.fillStyle = '#fff';
                    ctx.fillRect(drawX, drawY, size, size);
                }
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
            if (useAk) {
                img = npc.facing === -1 ? imgBoyAkLeft : imgBoyAkRight;
            } else {
                img = npc.facing === -1 ? imgBoyLeft : imgBoyRight;
            }
            const size = 16 * PIXEL_SIZE;
            const drawX = px - size / 2;
            const drawY = bottomY - size + bob;

            if (img.complete && img.naturalWidth > 0) {
                ctx.save();
                if (hitFlash) ctx.globalAlpha = 0.7;
                ctx.drawImage(img, drawX, drawY, size, size);
                if (hitFlash) {
                    ctx.globalAlpha = 0.5;
                    ctx.fillStyle = '#fff';
                    ctx.fillRect(drawX, drawY, size, size);
                }
                ctx.restore();
            } else {
                ctx.fillStyle = hitFlash ? '#fff' : '#f368e0';
                ctx.beginPath();
                ctx.arc(px, bottomY - size / 2, 10, 0, Math.PI * 2);
                ctx.fill();
            }

            const ammoRatio = npc.ammo / npc.maxAmmo;
            const barW = 50;
            const barX = px - barW / 2;
            const barY = drawY - 14 + bob;
            ctx.fillStyle = '#000';
            ctx.fillRect(barX, barY, barW, 3);
            ctx.fillStyle = npc.ammo > 0 ? '#f39c12' : '#666';
            ctx.fillRect(barX, barY, barW * ammoRatio, 3);

            if (npc.reloadTimer > 0) {
                const reloadRatio = 1 - (npc.reloadTimer / 180);
                ctx.fillStyle = '#ff0000';
                ctx.fillRect(barX, barY - 4, barW * reloadRatio, 2);
            }

            drawHpBar(npc, px, drawY - 8 + bob, 60);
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

    function applyBrush(gx, gy) {
        if (currentMaterial.id === MATERIALS.LASER.id || currentMaterial.id === MATERIALS.FULGER.id) return;

        if (currentMaterial.id === MATERIALS.NPC_HETES.id) {
            spawnNpc('hetes', gx, gy);
            return;
        }
        if (currentMaterial.id === MATERIALS.NPC_BOSS.id) {
            spawnNpc('boss', gx, gy);
            return;
        }
        if (currentMaterial.id === MATERIALS.NPC_BOY.id) {
            spawnNpc('boykisser', gx, gy);
            return;
        }
        if (currentMaterial.id === MATERIALS.AMMO_BOX.id) {
            spawnAmmoBox(gx, gy);
            return;
        }

        for (let dy = -brushSize; dy <= brushSize; dy++) {
            for (let dx = -brushSize; dx <= brushSize; dx++) {
                let nx = gx + dx;
                let ny = gy + dy;
                if (nx >= 0 && nx < GRID_WIDTH && ny >= 0 && ny < GRID_HEIGHT) {
                    let target = grid[ny][nx];
                    if (currentMaterial.id === 0) {
                        grid[ny][nx] = EMPTY_CELL();
                    } else {
                        if (target.id === 0) {
                            let cellColor = null;
                            if (currentMaterial.dynamicColor) {
                                cellColor = currentMaterial.color;
                            }
                            let initialLife = currentMaterial.life || 0;
                            grid[ny][nx] = { id: currentMaterial.id, life: initialLife, color: cellColor };
                        }
                    }
                }
            }
        }
    }

    window.setStaliniumColor = function(hexColor) {
        MATERIALS.STALINIUM.color = hexColor;
    };

    window.saveSandboxState = function() {
        const slot = document.getElementById('sb-slot-select').value || 'slot_1';
        currentSaveSlot = slot;
        const saveData = {
            timestamp: Date.now(),
            version: 10,
            data: grid,
            npcs: npcs.map(n => ({
                type: n.type, gx: n.gx, gy: n.gy, hp: n.hp, maxHp: n.maxHp,
                facing: n.facing, bossMode: n.bossMode,
                ammo: n.ammo, maxAmmo: n.maxAmmo,
                burstRemaining: n.burstRemaining, reloadTimer: n.reloadTimer
            })),
            ammoBoxes: ammoBoxes.map(b => ({ gx: b.gx, gy: b.gy, remaining: b.remaining }))
        };
        localStorage.setItem(`sandbox_soviet_v2_${slot}`, JSON.stringify(saveData));
        showToast(`Salvat în "${slot}"!`, '#27ae60');
    };

    window.loadSandboxState = function() {
        const slot = document.getElementById('sb-slot-select').value || 'slot_1';
        currentSaveSlot = slot;
        const saved = localStorage.getItem(`sandbox_soviet_v2_${slot}`);
        if (!saved) return showToast(`Nu există salvare în "${slot}"!`, '#c0392b');
        try {
            const parsed = JSON.parse(saved);
            if (!parsed.data || parsed.data.length !== GRID_HEIGHT || parsed.data[0].length !== GRID_WIDTH) {
                return showToast("Dimensiuni invalide în salvare!", '#c0392b');
            }
            grid = parsed.data;
            npcs = [];
            ammoBoxes = [];
            if (parsed.npcs) {
                for (const n of parsed.npcs) {
                    spawnNpc(n.type, n.gx, n.gy);
                    const last = npcs[npcs.length - 1];
                    if (last) {
                        last.hp = n.hp;
                        last.maxHp = n.maxHp;
                        last.facing = n.facing;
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
            showToast(`Încărcat din "${slot}"!`, '#2980b9');
        } catch (e) {
            showToast("Eroare la citirea salvării.", '#c0392b');
        }
    };

    window.exportSandboxFile = function() {
        const saveData = JSON.stringify({
            gridWidth: GRID_WIDTH, gridHeight: GRID_HEIGHT,
            data: grid,
            npcs: npcs.map(n => ({ type: n.type, gx: n.gx, gy: n.gy, hp: n.hp, maxHp: n.maxHp, facing: n.facing, ammo: n.ammo })),
            ammoBoxes: ammoBoxes.map(b => ({ gx: b.gx, gy: b.gy, remaining: b.remaining }))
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
                if (!parsed.data || parsed.data.length !== GRID_HEIGHT || parsed.data[0].length !== GRID_WIDTH) {
                    return showToast("Fișier invalid (dimensiuni greșite)!", '#c0392b');
                }
                grid = parsed.data;
                npcs = [];
                ammoBoxes = [];
                if (parsed.npcs) {
                    for (const n of parsed.npcs) {
                        spawnNpc(n.type, n.gx, n.gy);
                        const last = npcs[npcs.length - 1];
                        if (last) {
                            last.hp = n.hp; last.maxHp = n.maxHp; last.facing = n.facing;
                            if (n.ammo !== undefined) last.ammo = n.ammo;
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
                showToast("Fișier importat cu succes!", '#27ae60');
            } catch (err) {
                showToast("Fișier invalid!", '#c0392b');
            }
        };
        reader.readAsText(file);
    };

    function showToast(msg, color) {
        let toast = document.getElementById('sb-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'sb-toast';
            toast.style.cssText = `
                position: fixed; top: 20px; right: 20px; z-index: 9999;
                padding: 10px 18px; border-radius: 6px; color: #fff;
                font-family: 'Segoe UI', sans-serif; font-weight: bold;
                box-shadow: 0 4px 12px rgba(0,0,0,0.5);
                transition: opacity 0.3s;
            `;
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
        categoryContainer.style.cssText = 'display: flex; flex-direction: column; gap: 8px; max-height: 260px; overflow-y: auto; padding-right: 4px;';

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
                    btn.style.cssText = `
                        background: ${m.color}; color: #fff; border: 2px solid rgba(255,255,255,0.3);
                        padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 10px; font-weight: bold;
                        text-shadow: 1px 1px 1px #000; transition: transform 0.1s, border-color 0.1s;
                    `;
                    btn.onmouseover = () => btn.style.transform = 'scale(1.05)';
                    btn.onmouseout = () => btn.style.transform = 'scale(1)';
                    btn.onclick = () => {
                        currentMaterial = m;
                        if (selectedButton) {
                            selectedButton.style.borderColor = 'rgba(255,255,255,0.3)';
                            selectedButton.style.boxShadow = 'none';
                        }
                        btn.style.borderColor = '#fff';
                        btn.style.boxShadow = '0 0 8px #fff';
                        selectedButton = btn;
                    };
                    if (m.id === currentMaterial.id) {
                        btn.style.borderColor = '#fff';
                        btn.style.boxShadow = '0 0 8px #fff';
                        selectedButton = btn;
                    }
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
            <button onclick="window.backToMain()" style="background:#555; color:#fff; border:none; padding:6px; border-radius:4px; cursor:pointer; margin-top:2px; font-weight:bold;">Înapoi la meniu</button>
        `;
        ui.appendChild(controls);
        if (container) {
            container.appendChild(ui);
        } else {
            document.body.appendChild(ui);
        }

        document.getElementById('sb-brush').oninput = (e) => { brushSize = parseInt(e.target.value); };
        document.getElementById('sb-pause').onclick = (e) => {
            isPaused = !isPaused;
            e.target.innerText = isPaused ? 'Continuă' : 'Pauză';
        };
        document.getElementById('sb-clear').onclick = () => {
            grid = createGrid();
            npcs = [];
            projectiles = [];
            explosions = [];
            particles = [];
            laserBeams = [];
            ammoBoxes = [];
        };
        document.getElementById('sb-clear-npcs').onclick = () => {
            npcs = [];
            projectiles = [];
            ammoBoxes = [];
        };
    }

    canvas.addEventListener('mousedown', (e) => {
        if (window.currentMode !== 'SANDBOX') return;
        isMouseDown = true;
        updateMousePos(e);
        applyBrush(mouseX, mouseY);
    });

    canvas.addEventListener('mousemove', (e) => {
        if (window.currentMode !== 'SANDBOX') return;
        updateMousePos(e);
    });

    window.addEventListener('mouseup', () => { isMouseDown = false; });

    function updateMousePos(e) {
        const rect = canvas.getBoundingClientRect();
        let mx = Math.floor((e.clientX - rect.left) / rect.width * GRID_WIDTH);
        let my = Math.floor((e.clientY - rect.top) / rect.height * GRID_HEIGHT);
        mouseX = Math.max(0, Math.min(GRID_WIDTH - 1, mx));
        mouseY = Math.max(0, Math.min(GRID_HEIGHT - 1, my));
    }

    window.startSandboxMode = function() {
        if (typeof hideAllMenus === 'function') hideAllMenus();
        if (typeof stopMenuMusic === 'function') stopMenuMusic();

        window.currentMode = 'SANDBOX';
        window.gameActive = true;

        canvas.width = GRID_WIDTH * PIXEL_SIZE;
        canvas.height = GRID_HEIGHT * PIXEL_SIZE;
        canvas.style.width = canvas.width + 'px';
        canvas.style.height = canvas.height + 'px';

        grid = createGrid();
        npcs = [];
        projectiles = [];
        explosions = [];
        particles = [];
        laserBeams = [];
        ammoBoxes = [];

        createSandboxUI();

        sndSandboxBgm.currentTime = 0;
        sndSandboxBgm.play().catch(e => {});

        function loop() {
            if (window.currentMode !== 'SANDBOX') {
                sndSandboxBgm.pause();
                sndSandboxBgm.currentTime = 0;
                let ui = document.getElementById('sandbox-ui');
                if (ui) ui.remove();
                return;
            }

            if (isMouseDown && currentMaterial.id !== MATERIALS.LASER.id &&
                currentMaterial.id !== MATERIALS.FULGER.id &&
                currentMaterial.id !== MATERIALS.NPC_HETES.id &&
                currentMaterial.id !== MATERIALS.NPC_BOSS.id &&
                currentMaterial.id !== MATERIALS.NPC_BOY.id &&
                currentMaterial.id !== MATERIALS.AMMO_BOX.id) {
                applyBrush(mouseX, mouseY);
            }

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
})();