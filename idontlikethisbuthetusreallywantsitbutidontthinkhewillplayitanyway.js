// idontlikethisbuthetusreallywantsitbutidontthinkhewillplayitanyway.js
// Modul Clicker - OUR HETES V7
(() => {
    const canvas = document.getElementById('gameCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    // ==================== AUDIO ====================
    const sndClick = new Audio('clasic-jump.mp3');
    sndClick.volume = 0.5;
    const sndInternationale = new Audio('The Internationale (BEST INSTRUMENTAL) _ Интернационал _ L\'Internationale.mp3');
    sndInternationale.volume = 0.7;
    sndInternationale.loop = false;

    // ==================== MUZICĂ MOD CLICKER ====================
    const TRACKS = [
        { id: 'red-army', file: 'clicker-song.mp3', name: 'Красная Армия всех сильней - 8 bit remix', cost: 0 },
        { id: 'polyushko', file: 'Oh Fields, My Fields - Ayden George Remix.mp3', name: 'Полюшко поле - synthwave remix', cost: 10000 },
        { id: 'partisans', file: 'The Partisans Song (TNO_ WRRF Theme) - Ayden George.mp3', name: 'Партизанская - synthwave remix', cost: 10000 },
        { id: 'warszawianka', file: 'Whirlwinds of Danger (Long Version).mp3', name: 'Варшавянка - sovietwave remix', cost: 10000 },
        { id: 'serve-russia', file: 'To Serve Russia! (Synthwave remix).mp3', name: 'Служить России - synthwave remix', cost: 10000 },
        { id: 'ultramarin', file: 'ultramarin - naukograd.mp3', name: 'Ультрамарин', cost: 10000 },
        { id: 'tyomnaya', file: 'tyomnaya-noch-ayden.mp3', name: 'Тёмная ночь', cost: 10000 },
        { id: 'lenin-young', file: 'И вновь продолжается бой (Lenin is Young Again) 8 Bit (mp3cut.net).mp3', name: 'И вновь продолжается бой - 8 bit remix', cost: 10000 }
    ];

    let currentTrackId = 'red-army';
    let ownedTracks = ['red-army'];
    let masterVolume = 0.35;
    let musicAudio = null;
    let lastMusicTry = 0;

    let musicLoadedId = null;

    function buildMusic(trackId) {
        const track = TRACKS.find(t => t.id === trackId) || TRACKS[0];
        if (musicAudio) {
            try { musicAudio.pause(); } catch(e) {}
        }
        musicAudio = new Audio(track.file);
        musicAudio.loop = true;
        musicAudio.volume = masterVolume;
        musicLoadedId = track.id;
    }

    function initMusicAudio() {
        if (musicAudio && musicLoadedId === currentTrackId) {
            musicAudio.volume = masterVolume;
            return;
        }
        buildMusic(currentTrackId);
    }

    function changeTrack(trackId) {
        if (!ownedTracks.includes(trackId)) return;
        const track = TRACKS.find(t => t.id === trackId);
        if (!track) return;
        currentTrackId = trackId;
        buildMusic(trackId);
        updateClickerMusic(true);
    }

    function buyTrack(trackId) {
        const track = TRACKS.find(t => t.id === trackId);
        if (!track) return;
        if (ownedTracks.includes(trackId)) {
            changeTrack(trackId);
            saveScore();
            renderMusicList();
            updateClickerUI();
            return;
        }
        if (clickerScore < track.cost) return;
        clickerScore -= track.cost;
        ownedTracks.push(trackId);
        playClick();
        changeTrack(trackId);
        saveScore();
        renderMusicList();
        updateClickerUI();
    }

    function isInternationalePlaying() {
        return !sndInternationale.paused && !sndInternationale.ended;
    }

    function updateClickerMusic(force) {
        const shouldPlay = currentMode === 'CLICKER' && !cutsceneActive && !isInternationalePlaying() && !revoltSceneActive;
        if (shouldPlay) {
            if (musicAudio && musicAudio.paused) {
                const now = performance.now();
                if (force || now - lastMusicTry > 1000) {
                    lastMusicTry = now;
                    try { musicAudio.play().catch(() => {}); } catch(e) {}
                }
            }
        } else if (musicAudio && !musicAudio.paused) {
            try { musicAudio.pause(); } catch(e) {}
        }
    }

    function stopClickerMusic() {
        if (musicAudio) try { musicAudio.pause(); } catch(e) {}
        try { sndInternationale.pause(); } catch(e) {}
    }

    function playClick() {
        try { sndClick.currentTime = 0; sndClick.play().catch(() => {}); } catch(e) {}
    }
    function playInternationale() {
        try { sndInternationale.currentTime = 0; sndInternationale.play().catch(() => {}); } catch(e) {}
        updateClickerMusic(true);
    }
    function stopInternationale() {
        try { sndInternationale.pause(); sndInternationale.currentTime = 0; } catch(e) {}
    }

    // ==================== STARE ====================
    let clickerScore = 0;
    let clickValue = 1;
    let upgradeClickLevel = 0;
    let bgIndex = 1;
    let leninBustOwned = false;
    let leninBustOnScreen = false;
    let revolutionUnlocked = false;
    let revolutionConfirmUntil = 0;
    let cpsClicks = [];

    // ==================== PRAGURI PERSONAJE ====================
    // Praguri de bază la 0 revoluții
    const PROLETAR_BASE_SCORE   = 5000;
    const COMMUNIST_BASE_SCORE  = 20000;
    const EPIKPUYA_BASE_SCORE   = 50000;
    const BOLSHEVIK_BASE_SCORE  = 85000;
    const LENIN_BASE_SCORE      = 150000;
    const STALIN_BASE_SCORE     = 250000;

    // Offset per personaj după revoluție (liniar, crescător cu rangul)
    // rank 1 = 20k, rank 2 = 30k, rank 3 = 40k, rank 4 = 50k, rank 5 = 70k, rank 6 = 100k
    const CHAR_OFFSET_PER_REV = [0, 20000, 30000, 40000, 50000, 70000, 100000];

    function charOffset(rank) {
        return CHAR_OFFSET_PER_REV[rank] * revolutionCount;
    }

    function getProletarScore()   { return PROLETAR_BASE_SCORE  + charOffset(1); }
    function getCommunistScore()  { return COMMUNIST_BASE_SCORE + charOffset(2); }
    function getEpikPuyaScore()   { return EPIKPUYA_BASE_SCORE  + charOffset(3); }
    function getBolshevikScore()  { return BOLSHEVIK_BASE_SCORE + charOffset(4); }
    function getLeninScore()      { return LENIN_BASE_SCORE     + charOffset(5); }
    function getStalinScore()     { return STALIN_BASE_SCORE    + charOffset(6); }

    // Prag "capitalism" — doar pentru fundal, nu mai e personaj
    function getCapitalismScore() { return getStalinScore() + 50000; }

    // ==================== PRAG REVOLUȚIE ====================
    const REVOLUTION_BASE_SCORE = 350000;
    const REVOLUTION_SCORE_STEP = 250000;
    const MAX_REVOLUTIONS = 69;

    function getRevolutionScore() {
        return REVOLUTION_BASE_SCORE + REVOLUTION_SCORE_STEP * revolutionCount;
    }

    // Multiplicator liniar blând: ×1, ×1.5, ×2, ×2.5...
    function multiplierForRevolutions(n) { return 1 + n * 0.5; }

    const BUST_COST = 30000;
    const BUST_BOOST_MULT = 2;
    const BUST_BOOST_DURATION = 15000;
    const BUST_BOOST_COOLDOWN = 20000;
    const BUST_CLICK_FRACTION = 0.7;
    let bustBoostActive = false;
    let bustBoostEnd = 0;
    let bustBoostCooldownEnd = 0;
    let lastCharRank = 0;

    let boykisserBolshevikUnlocked = false;
    let leninUnlocked = false;
    let leninBustUnlocked = false;
    let stalinUnlocked = false;

    let vodkaActive = false;
    let vodkaEndTime = 0;
    let vodkaCooldownEnd = 0;
    const VODKA_DURATION = 10000;
    const VODKA_COOLDOWN = 30000;
    const VODKA_MULTIPLIER = 5;
    const VODKA_COST = 1500;

    let fuel = 0;
    let generators = 0;
    let generatorAccumulator = 0;
    const MATERIAL_COST = 500;
    const MATERIAL_QUEUE_LIMIT = 5;
    const MATERIAL_COOLDOWN = 8000;
    let materialsInQueue = 0;
    let materialQueueResetTime = 0;
    const FUEL_PER_GENERATOR = 75;

    const UPGRADE_CLICK_BASE_COST = 250;
    const UPGRADE_CLICK_MULT = 1.5;

    // ==================== STATISTICI ====================
    const STAT_DEFAULTS = {
        puyaCaught: 0,
        fuelUsed: 0,
        totalClicks: 0,
        playTime: 0,
        revolutions: 0,
        totalScoreEarned: 0,
        dolariClicked: 0,
        upgradesBought: 0,
        vodkaUsed: 0,
        bustBoosts: 0,
        plansCompleted: 0,
        generatorScore: 0,
        highestScore: 0,
        bestClickValue: 0,
        bestCPS: 0,
        fastestRevolutionMs: 0,
        lastRevolutionPlayTime: 0
    };
    let stats = Object.assign({}, STAT_DEFAULTS);

    // plan cincinal
    let planStartTime = 0;
    let planActive = false;
    let planCompleted = false;
    let planScoreAtStart = 0;
    const PLAN_DURATION = 5 * 60 * 1000;
    const PLAN_REWARD = 5000;
    let planRewardClaimed = false;

    // revolutie
    let revolutionMultiplier = 1;
    let revolutionCount = 0;
    let revoltSceneActive = false;
    let revoltSceneTime = 0;
    let revoltSceneStage = 0;

    let particles = [];
    let fallingItems = [];
    let fallingSpawnTimer = 0;

    const CHARACTER = { x: 0, y: 0, size: 220 };

    let cutsceneActive = false;
    let cutsceneVideo = null;
    let cutsceneHint = null;
    let cutscenePendingAchievement = null;

    const imgs = {};
    const imgPaths = {
        bg1: 'clicker-1.jpeg',
        bg2: 'clicker-2.jpeg',
        puya: 'puya.png',
        proletar: 'proletar-puya.png',
        communist: 'communist-puya.png',
        epikpuya: 'cool-puya.png',
        bolshevik: 'bolshevik-boykisser.png',
        dolari: 'bani-dolaresi.png',
        vodka: 'vodka.png',
        lenin: 'lenin.png',
        stalin: 'stalin.png',
        leninBust: 'lenin-bust.png',
        generator: 'generator.png'
    };
    Object.entries(imgPaths).forEach(([k, path]) => {
        const img = new Image();
        img.src = path;
        imgs[k] = img;
    });

    // ==================== PERSISTENȚĂ ====================
    function ensureClickerStats() {
        if (!window.gameStats) window.gameStats = {};
        if (!window.gameStats.clicker) {
            window.gameStats.clicker = {
                clickValue: 1,
                upgradeClickLevel: 0,
                fuel: 0,
                generators: 0,
                leninBustOwned: false,
                boykisserBolshevikUnlocked: false,
                leninUnlocked: false,
                leninBustUnlocked: false,
                stalinUnlocked: false,
                revolutionUnlocked: false,
                revolutionMultiplier: 1,
                revolutionCount: 0,
                ownedTracks: ['red-army'],
                currentTrackId: 'red-army',
                masterVolume: 0.35
            };
        }
        return window.gameStats.clicker;
    }

    function ensureStatsObject() {
        if (!window.gameStats) window.gameStats = {};
        if (!window.gameStats.clickerStats) {
            window.gameStats.clickerStats = Object.assign({}, STAT_DEFAULTS);
        }
        return window.gameStats.clickerStats;
    }

    function loadScore() {
        if (!window.gameStats) window.gameStats = {};
        clickerScore = window.gameStats.clickerScore || 0;
        const cs = ensureClickerStats();
        clickValue = cs.clickValue || 1;
        upgradeClickLevel = cs.upgradeClickLevel || 0;
        fuel = cs.fuel || 0;
        generators = cs.generators || 0;
        leninBustOwned = !!cs.leninBustOwned;
        boykisserBolshevikUnlocked = !!cs.boykisserBolshevikUnlocked;
        leninUnlocked = !!cs.leninUnlocked;
        leninBustUnlocked = !!cs.leninBustUnlocked;
        stalinUnlocked = !!cs.stalinUnlocked;
        const st = ensureStatsObject();
        revolutionCount = Math.max(cs.revolutionCount || 0, st.revolutions || 0);
        revolutionMultiplier = multiplierForRevolutions(revolutionCount);
        revolutionUnlocked = !!cs.revolutionUnlocked || !!(window.gameStats.achievements && window.gameStats.achievements.revolutionUnlocked) || revolutionCount > 0;

        const validIds = TRACKS.map(t => t.id);
        let owned = Array.isArray(cs.ownedTracks) ? cs.ownedTracks.filter(id => validIds.includes(id)) : [];
        owned = owned.filter((id, i) => owned.indexOf(id) === i);
        if (!owned.includes('red-army')) owned.unshift('red-army');
        ownedTracks = owned;
        currentTrackId = (cs.currentTrackId && ownedTracks.includes(cs.currentTrackId)) ? cs.currentTrackId : 'red-army';
        masterVolume = cs.masterVolume !== undefined ? cs.masterVolume : 0.35;

        Object.keys(STAT_DEFAULTS).forEach(k => {
            const v = st[k];
            stats[k] = (typeof v === 'number' && isFinite(v)) ? v : STAT_DEFAULTS[k];
        });
        stats.revolutions = revolutionCount;
    }

    function saveScore() {
        if (!window.gameStats) window.gameStats = {};
        window.gameStats.clickerScore = Math.floor(clickerScore);
        const cs = ensureClickerStats();
        cs.clickValue = clickValue;
        cs.upgradeClickLevel = upgradeClickLevel;
        cs.fuel = fuel;
        cs.generators = generators;
        cs.leninBustOwned = leninBustOwned;
        cs.boykisserBolshevikUnlocked = boykisserBolshevikUnlocked;
        cs.leninUnlocked = leninUnlocked;
        cs.leninBustUnlocked = leninBustUnlocked;
        cs.stalinUnlocked = stalinUnlocked;
        cs.revolutionMultiplier = revolutionMultiplier;
        cs.revolutionCount = revolutionCount;
        cs.revolutionUnlocked = revolutionUnlocked;
        cs.ownedTracks = ownedTracks.slice();
        cs.currentTrackId = currentTrackId;
        cs.masterVolume = masterVolume;

        const st = ensureStatsObject();
        stats.revolutions = revolutionCount;
        Object.keys(STAT_DEFAULTS).forEach(k => { st[k] = stats[k]; });
        if (!window.gameStats.achievements) window.gameStats.achievements = {};
        if (revolutionUnlocked) window.gameStats.achievements.revolutionUnlocked = true;

        if (typeof window.saveStats === 'function') window.saveStats();
        if (typeof window.syncStatsToCloud === 'function') window.syncStatsToCloud();
    }

    // ==================== HELPERS ====================
    function getCharacterType() {
        if (clickerScore >= getStalinScore()) return 'stalin';
        if (clickerScore >= getLeninScore()) return 'lenin';
        if (clickerScore >= getBolshevikScore()) return 'bolshevik';
        if (clickerScore >= getEpikPuyaScore()) return 'epikpuya';
        if (clickerScore >= getCommunistScore()) return 'communist';
        if (clickerScore >= getProletarScore()) return 'proletar';
        return 'puya';
    }

    function getCharacterName() {
        const t = getCharacterType();
        if (t === 'stalin') return 'Iosif Vissarionovici Stalin';
        if (t === 'lenin') return 'Vladimir Ilici Lenin';
        if (t === 'bolshevik') return 'Boykisser Bolșevic';
        if (t === 'epikpuya') return 'Epik Puya';
        if (t === 'communist') return 'Puya Comunist';
        if (t === 'proletar') return 'Puya Proletar';
        return 'Puya';
    }

    function getCharacterMultiplier() {
        const t = getCharacterType();
        if (t === 'stalin') return 13;
        if (t === 'lenin') return 9;
        if (t === 'bolshevik') return 6;
        if (t === 'epikpuya') return 4;
        if (t === 'communist') return 3;
        if (t === 'proletar') return 2;
        return 1;
    }

    function getCharacterRank() {
        if (clickerScore >= getStalinScore()) return 6;
        if (clickerScore >= getLeninScore()) return 5;
        if (clickerScore >= getBolshevikScore()) return 4;
        if (clickerScore >= getEpikPuyaScore()) return 3;
        if (clickerScore >= getCommunistScore()) return 2;
        if (clickerScore >= getProletarScore()) return 1;
        return 0;
    }

    function getFallingMultiplier() {
        return 1 + (getCharacterMultiplier() - 1) * 0.2;
    }

    function getFallingUpgradeMultiplier() {
        return 1 + (clickValue - 1) * 0.2;
    }

    function getGeneratorUpgradeMultiplier() {
        return 1 + (clickValue - 1) * 0.1;
    }

    function getGeneratorCharMultiplier() {
        return 1 + (getCharacterMultiplier() - 1) * 0.1;
    }

    function getGeneratorGain() {
        let gain = FUEL_PER_GENERATOR * generators * getGeneratorUpgradeMultiplier() * getGeneratorCharMultiplier();
        gain *= revolutionMultiplier;
        if (vodkaActive) gain *= VODKA_MULTIPLIER;
        if (bustBoostActive) gain *= BUST_BOOST_MULT;
        return Math.floor(gain);
    }

    function getFallingBonus() {
        let base = 50 * getFallingUpgradeMultiplier() * getFallingMultiplier();
        base *= revolutionMultiplier;
        if (bustBoostActive) base *= BUST_BOOST_MULT;
        if (vodkaActive) base *= VODKA_MULTIPLIER;
        return Math.floor(base);
    }

    function trackCharacterChange() {
        const r = getCharacterRank();
        if (r !== lastCharRank) {
            // Internaționala la Boykisser DOAR în prima rundă (revolutionCount === 0)
            if (lastCharRank < 4 && r >= 4 && boykisserBolshevikUnlocked && revolutionCount === 0) playInternationale();
            // Cutscene Lenin — o singură dată (la deblocare)
            if (lastCharRank < 5 && r >= 5 && leninUnlocked) startCharacterCutscene('lenin', false);
            // Cutscene Stalin — o singură dată (la deblocare)
            if (lastCharRank < 6 && r >= 6 && stalinUnlocked) startCharacterCutscene('stalin', false);
            lastCharRank = r;
        }
    }

    function getCharacterClickValue() {
        let base = clickValue * getCharacterMultiplier();
        base *= revolutionMultiplier;
        if (bustBoostActive) base *= BUST_BOOST_MULT;
        if (vodkaActive) base *= VODKA_MULTIPLIER;
        return Math.floor(base);
    }

    function getUpgradeClickCost() {
        return Math.floor(UPGRADE_CLICK_BASE_COST * Math.pow(UPGRADE_CLICK_MULT, upgradeClickLevel));
    }

    function computeCharacterPosition() {
        CHARACTER.x = canvas.width / 2 - CHARACTER.size / 2;
        CHARACTER.y = canvas.height / 2 - CHARACTER.size / 2 + 20;
    }

    function getGeneratorRect() {
        let gs = 140;
        return {
            x: CHARACTER.x - gs - 40,
            y: CHARACTER.y + (CHARACTER.size - gs) / 2,
            size: gs
        };
    }

    function getLeninBustRect() {
        let bs = 140;
        return {
            x: CHARACTER.x + CHARACTER.size + 40,
            y: CHARACTER.y + (CHARACTER.size - bs) / 2,
            size: bs
        };
    }

    function addScore(amount, source) {
        clickerScore += amount;
        stats.totalScoreEarned += amount;
        if (source === 'gen') stats.generatorScore += amount;
        if (clickerScore > stats.highestScore) stats.highestScore = Math.floor(clickerScore);
    }

    function formatTime(ms) {
        const totalSecs = Math.floor(ms / 1000);
        const h = Math.floor(totalSecs / 3600);
        const m = Math.floor((totalSecs % 3600) / 60);
        const sec = totalSecs % 60;
        return h > 0 ? `${h}h ${m}m ${sec}s` : `${m}m ${sec}s`;
    }

    // ==================== ACHIEVEMENTS ====================
    function showAchievement(name, sub, imgSrc) {
        if (typeof window.showAchievementPopup === 'function') {
            window.showAchievementPopup(name, sub, imgSrc);
        }
    }

    function triggerBoykisserAchievement() {
        if (boykisserBolshevikUnlocked) return;
        boykisserBolshevikUnlocked = true;
        if (!window.gameStats.achievements) window.gameStats.achievements = {};
        window.gameStats.achievements.boykisserBolshevikUnlocked = true;
        if (revolutionCount === 0) playInternationale();
        showAchievement(
            'Victoria Bolsevismului - Armata Boykisser',
            'Trebuie să îl găsești la Modul Clicker. Good boy dyadya :3',
            'Mascota revolucionaria bajo la nieve.png'
        );
        if (typeof window.updateAchievementsUI === 'function') window.updateAchievementsUI();
        saveScore();
    }

    function triggerLeninAchievement() {
        if (leninUnlocked) return;
        leninUnlocked = true;
        if (!window.gameStats.achievements) window.gameStats.achievements = {};
        window.gameStats.achievements.leninUnlocked = true;
        saveScore();
        startCharacterCutscene('lenin', true);
    }

    function triggerStalinAchievement() {
        if (stalinUnlocked) return;
        stalinUnlocked = true;
        if (!window.gameStats.achievements) window.gameStats.achievements = {};
        window.gameStats.achievements.stalinUnlocked = true;
        saveScore();
        startCharacterCutscene('stalin', true);
    }

    function triggerLeninBustAchievement() {
        if (leninBustUnlocked) return;
        leninBustUnlocked = true;
        if (!window.gameStats.achievements) window.gameStats.achievements = {};
        window.gameStats.achievements.leninBustUnlocked = true;
        playInternationale();
        showAchievement(
            'Bustul Ultra Lenin International',
            'Ai cumpărat Bustul Lenin :3 Good boy dyadya :3',
            'ultra-lenin.png'
        );
        if (typeof window.updateAchievementsUI === 'function') window.updateAchievementsUI();
        saveScore();
    }

    function triggerRevolutionAchievement() {
        if (revolutionUnlocked && window.gameStats.achievements && window.gameStats.achievements.revolutionUnlocked) return;
        revolutionUnlocked = true;
        if (!window.gameStats.achievements) window.gameStats.achievements = {};
        window.gameStats.achievements.revolutionUnlocked = true;
        showAchievement(
            'Revoluția Bolșevică',
            'Fă o revoluție la Modul Clicker. Good boy dyadya :3',
            'Lenin în Piața Revoluției, sub ninsori.png'
        );
        if (typeof window.updateAchievementsUI === 'function') window.updateAchievementsUI();
        saveScore();
    }

    // ==================== CUTSCENE VIDEO (generic) ====================
    function startCharacterCutscene(character, firstTime) {
        if (cutsceneActive) return;

        // Oprim Internaționala imediat ce începe cutscene-ul
        stopInternationale();
        cutsceneActive = true;
        updateClickerMusic(true);

        let videoSrc, ach;
        if (character === 'lenin') {
            videoSrc = 'lenin-clicker.mp4';
            ach = firstTime ? {
                name: 'Lenin traieste!',
                sub: 'Modul Clicker. Good boy dyadya :3',
                img: 'lenin-achivement-clicker.jpg'
            } : null;
        } else if (character === 'stalin') {
            videoSrc = 'stalin-clicker.mp4';
            ach = firstTime ? {
                name: 'Sigma Mogger Stalin',
                sub: 'Horoso dyadya acuma la munca pentru Stalin si Patrie!',
                img: 'stalin-achivement-clicker.jpg'
            } : null;
        } else {
            return;
        }

        cutscenePendingAchievement = ach;

        const vid = document.createElement('video');
        cutsceneVideo = vid;
        vid.src = videoSrc;
        vid.style.cssText = `
            position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
            background: black; z-index: 999999; object-fit: contain;
            cursor: ${firstTime ? 'none' : 'default'};
        `;
        vid.autoplay = true;
        vid.controls = false;
        document.body.appendChild(vid);

        if (!firstTime) {
            const SKIP_PRESSES_NEEDED = 3;
            let skipPresses = 0;
            const skipBtn = document.createElement('button');
            const skipLabel = () => `Sari peste: apasă de ${SKIP_PRESSES_NEEDED} ori (${skipPresses}/${SKIP_PRESSES_NEEDED})`;
            skipBtn.innerText = skipLabel();
            skipBtn.style.cssText = `
                position: fixed; right: 16px; bottom: 16px; z-index: 1000000;
                color: #fff; background: rgba(0,0,0,0.65); padding: 10px 16px;
                border: 2px solid #ffcc00; border-radius: 8px; cursor: pointer;
                font: bold 14px Segoe UI, sans-serif;
            `;
            skipBtn.onclick = (e) => {
                e.stopPropagation();
                skipPresses++;
                if (skipPresses >= SKIP_PRESSES_NEEDED) {
                    endCharacterCutscene();
                } else {
                    skipBtn.innerText = skipLabel();
                }
            };
            cutsceneHint = skipBtn;
            document.body.appendChild(skipBtn);
        }

        let started = false;
        vid.addEventListener('playing', () => { started = true; });
        vid.addEventListener('ended', () => endCharacterCutscene());
        vid.addEventListener('error', () => endCharacterCutscene());
        setTimeout(() => {
            if (cutsceneActive && cutsceneVideo === vid && !started) endCharacterCutscene();
        }, 10000);

        vid.play().catch(() => {
            endCharacterCutscene();
        });
    }

    function endCharacterCutscene() {
        if (!cutsceneActive) return;
        cutsceneActive = false;
        updateClickerMusic(true);
        if (cutsceneHint) { cutsceneHint.remove(); cutsceneHint = null; }
        if (cutsceneVideo) {
            try { cutsceneVideo.pause(); } catch(e) {}
            cutsceneVideo.remove();
            cutsceneVideo = null;
        }
        if (cutscenePendingAchievement) {
            const a = cutscenePendingAchievement;
            cutscenePendingAchievement = null;
            showAchievement(a.name, a.sub, a.img);
            if (typeof window.updateAchievementsUI === 'function') window.updateAchievementsUI();
        }
    }

    // Păstrăm numele vechi ca alias (pentru compatibilitate)
    const startLeninCutscene = (firstTime) => startCharacterCutscene('lenin', firstTime);
    const endLeninCutscene = endCharacterCutscene;

    // ==================== REVOLUTIE ====================
    function canRevolt() {
        if (revolutionCount >= 70) return false;
        return clickerScore >= getRevolutionScore() && !revoltSceneActive && !cutsceneActive;
    }

    function checkRevolution() { /* intenționat gol */ }

    function requestRevolution() {
        if (!canRevolt()) return;
        if (revolutionCount >= 70) {
            updateClickerUI();
            return;
        }
        const now = performance.now();
        if (now > revolutionConfirmUntil) {
            revolutionConfirmUntil = now + 4000;
            playClick();
            updateClickerUI();
            return;
        }
        revolutionConfirmUntil = 0;
        startRevolution();
    }

    function getRevolutionButtonRect() {
        return { x: canvas.width / 2 - 190, y: canvas.height - 82, w: 380, h: 56 };
    }

    function startRevolution() {
        if (revoltSceneActive) return;
        if (revolutionCount >= 70) return;

        revoltSceneActive = true;
        revoltSceneTime = performance.now();
        revoltSceneStage = 0;
        revolutionConfirmUntil = 0;

        if (musicAudio) try { musicAudio.pause(); } catch(e) {}
        playInternationale();
        updateClickerUI();
    }

    function endRevolution() {
        if (!revoltSceneActive) return;
        revoltSceneActive = false;

        const runTime = stats.playTime - stats.lastRevolutionPlayTime;
        if (runTime > 0 && (stats.fastestRevolutionMs === 0 || runTime < stats.fastestRevolutionMs)) {
            stats.fastestRevolutionMs = Math.floor(runTime);
        }
        stats.lastRevolutionPlayTime = stats.playTime;

        clickerScore = 0;
        revolutionCount++;
        revolutionMultiplier = multiplierForRevolutions(revolutionCount);
        stats.revolutions = revolutionCount;

        bgIndex = 1;
        lastCharRank = getCharacterRank();
        fallingItems = [];
        particles = [];

        planActive = false;
        planCompleted = false;
        planRewardClaimed = false;

        triggerRevolutionAchievement();

        if (revolutionCount >= 70) {
            showAchievement(
                'Sfârșitul unei Ere — URSS (1922–1991)',
                'Ai făcut 70 de revoluții. Uniunea Sovietică s-a destrămat. Mulțumim, tovarășe!',
                'lenin.png'
            );
        }

        saveScore();
        updateClickerMusic(true);
        updateClickerUI();
    }

    function updateRevolution(now) {
        if (!revoltSceneActive) return;
        const elapsed = now - revoltSceneTime;

        if (elapsed < 3000) {
            revoltSceneStage = 0;
        } else if (elapsed < 6000) {
            revoltSceneStage = 1;
        } else if (elapsed < 9000) {
            revoltSceneStage = 2;
        } else if (elapsed >= 11000) {
            endRevolution();
        }
    }

    const STAR_RINGS = [
        { n: 10, base: 95,  speed:  1.15, size: 13, phase: 0.0 },
        { n: 16, base: 170, speed: -0.85, size: 15, phase: 1.7 },
        { n: 22, base: 245, speed:  0.55, size: 17, phase: 3.4 }
    ];

    function drawRevolution() {
        if (!revoltSceneActive) return;
        const elapsed = performance.now() - revoltSceneTime;
        const t = elapsed / 1000;
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;

        const alpha = Math.min(0.85, elapsed / 1000);
        ctx.fillStyle = `rgba(180, 0, 0, ${alpha})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const fade = Math.min(1, elapsed / 800);

        ctx.globalAlpha = 0.12 * fade;
        ctx.fillStyle = '#ffdd00';
        drawStar(cx, cy, 5, 200 + Math.sin(t * 1.5) * 25, 85, t * 0.4);

        STAR_RINGS.forEach((ring, ri) => {
            const rx = ring.base * (1 + 0.30 * Math.sin(t * 1.2 + ring.phase));
            const ry = ring.base * (1 + 0.30 * Math.cos(t * 0.9 + ring.phase * 1.7));
            const spin = t * ring.speed;
            for (let i = 0; i < ring.n; i++) {
                const a = spin + (i / ring.n) * Math.PI * 2;
                const x = cx + Math.cos(a) * rx;
                const y = cy + Math.sin(a) * ry;
                const sz = ring.size * (0.8 + 0.3 * Math.sin(t * 3 + i + ri));
                ctx.globalAlpha = fade;
                ctx.fillStyle = (i % 2 === 0) ? '#ffdd00' : '#ffaa00';
                drawStar(x, y, 5, sz, sz / 2.2, a * 2 + t);
            }
        });
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 48px Segoe UI';
        ctx.textAlign = 'center';
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#000';

        let text = '';
        if (revoltSceneStage === 0) text = 'MUNCITORII SE RIDICĂ!';
        else if (revoltSceneStage === 1) text = 'JOS CAPITALISMUL!';
        else if (revoltSceneStage === 2) text = 'TRĂIASCĂ LENIN!';
        ctx.fillText(text, cx, cy - 30);

        ctx.font = 'bold 24px Segoe UI';
        ctx.fillStyle = '#ffdd00';
        ctx.fillText('REVOLUȚIA BOLȘEVICĂ', cx, cy + 30);

        const progress = Math.min(1, elapsed / 11000);
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(cx - 200, cy + 80, 400, 20);
        ctx.fillStyle = '#ffdd00';
        ctx.fillRect(cx - 200, cy + 80, 400 * progress, 20);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - 200, cy + 80, 400, 20);

        ctx.textAlign = 'left';
    }

    // ==================== PLAN CINCINAL ====================
    function startPlan() {
        if (planActive || planCompleted) return;
        planActive = true;
        planStartTime = performance.now();
        planScoreAtStart = clickerScore;
        planRewardClaimed = false;
    }

    function checkPlan(now) {
        if (!planActive) return;
        const elapsed = now - planStartTime;
        if (elapsed >= PLAN_DURATION) {
            planActive = false;
            planCompleted = true;
            stats.plansCompleted++;
        }
    }

    function claimPlanReward() {
        if (!planCompleted || planRewardClaimed) return;
        planRewardClaimed = true;
        addScore(PLAN_REWARD);
        playClick();
        saveScore();
        updateClickerUI();
    }

    // ==================== FALLING ITEMS ====================
    function spawnFallingItem() {
        let r = Math.random();
        let type = r < 0.10 ? 'dolari' : 'puya';
        let size = type === 'dolari' ? 70 : 100;
        let x = 80 + Math.random() * (canvas.width - 160 - size);
        let speed = 1.5 + Math.random() * 1.5;
        fallingItems.push({
            type, x, y: -size, size, speed,
            rot: 0, rotSpeed: (Math.random() - 0.5) * 0.1,
            img: imgs[type]
        });
    }

    function spawnParticle(x, y, kind, count) {
        count = count || 8;
        for (let i = 0; i < count; i++) {
            particles.push({
                x, y,
                vx: (Math.random() - 0.5) * 5,
                vy: (Math.random() - 0.5) * 5 - 1.5,
                life: 900,
                bornAt: performance.now(),
                kind,
                size: 14 + Math.random() * 12
            });
        }
    }

    // ==================== CLICK HANDLER ====================
    function handleClickerClick(mx, my) {
        if (cutsceneActive || revoltSceneActive) return;

        if (canRevolt()) {
            const rb = getRevolutionButtonRect();
            if (mx >= rb.x && mx <= rb.x + rb.w && my >= rb.y && my <= rb.y + rb.h) {
                requestRevolution();
                return;
            }
        }

        stats.totalClicks++;
        const nowC = performance.now();
        cpsClicks.push(nowC);
        while (cpsClicks.length && nowC - cpsClicks[0] > 1000) cpsClicks.shift();
        if (cpsClicks.length > stats.bestCPS) stats.bestCPS = cpsClicks.length;

        let cs = CHARACTER.size;
        if (mx >= CHARACTER.x && mx <= CHARACTER.x + cs && my >= CHARACTER.y && my <= CHARACTER.y + cs) {
            let add = getCharacterClickValue();
            if (add > stats.bestClickValue) stats.bestClickValue = add;
            addScore(add);
            playClick();
            let charType = getCharacterType();
            spawnParticle(CHARACTER.x + cs/2, CHARACTER.y + cs/2, 'star', (charType === 'lenin' || charType === 'stalin') ? 14 : 8);
            if (charType === 'lenin' || charType === 'stalin') spawnParticle(CHARACTER.x + cs/2, CHARACTER.y + cs/2, 'heart', 6);
            checkMilestones();
            saveScore();
            return;
        }

        for (let i = fallingItems.length - 1; i >= 0; i--) {
            let it = fallingItems[i];
            if (mx >= it.x && mx <= it.x + it.size && my >= it.y && my <= it.y + it.size) {
                playClick();
                if (it.type === 'dolari') {
                    stats.dolariClicked++;
                    clickerScore = Math.max(0, clickerScore - 100);
                    spawnParticle(it.x + it.size/2, it.y + it.size/2, 'red', 10);
                } else {
                    let bonus = getFallingBonus();
                    addScore(bonus);
                    stats.puyaCaught++;
                    spawnParticle(it.x + it.size/2, it.y + it.size/2, 'star', 16);
                }
                fallingItems.splice(i, 1);
                checkMilestones();
                saveScore();
                return;
            }
        }

        if (leninBustOwned && leninBustOnScreen) {
            let b = getLeninBustRect();
            if (mx >= b.x && mx <= b.x + b.size && my >= b.y && my <= b.y + b.size) {
                playClick();
                let nowB = performance.now();
                if (!bustBoostActive && nowB >= bustBoostCooldownEnd) {
                    bustBoostActive = true;
                    bustBoostEnd = nowB + BUST_BOOST_DURATION;
                    bustBoostCooldownEnd = nowB + BUST_BOOST_COOLDOWN;
                    stats.bustBoosts++;
                }
                let bonus = Math.max(1, Math.floor(getCharacterClickValue() * BUST_CLICK_FRACTION));
                addScore(bonus);
                for (let i = 0; i < 14; i++) spawnParticle(b.x + b.size/2, b.y + b.size/2, Math.random() < 0.5 ? 'heart' : 'star', 1);
                checkMilestones();
                saveScore();
                return;
            }
        }
    }

    function checkMilestones() {
        trackCharacterChange();
        if (clickerScore >= getCapitalismScore() && bgIndex !== 2) bgIndex = 2;
        if (clickerScore >= getBolshevikScore() && !boykisserBolshevikUnlocked) {
            triggerBoykisserAchievement();
        }
        if (clickerScore >= getLeninScore() && !leninUnlocked) {
            triggerLeninAchievement();
        }
        if (clickerScore >= getStalinScore() && !stalinUnlocked) {
            triggerStalinAchievement();
        }
        checkRevolution();
    }

    // ==================== UI PANEL ====================
    let uiPanel = null;
    let musicMenuOpen = false;
    let statsMenuOpen = false;
    let planMenuOpen = false;

    function createClickerUI() {
        let old = document.getElementById('clicker-ui');
        if (old) old.remove();

        let container = document.getElementById('game-container');
        if (container) {
            container.style.display = 'flex';
            container.style.flexDirection = 'row';
            container.style.alignItems = 'flex-start';
            container.style.justifyContent = 'center';
            container.style.gap = '15px';
        }

        uiPanel = document.createElement('div');
        uiPanel.id = 'clicker-ui';
        uiPanel.style.cssText = `
            position: relative; z-index: 1000;
            background: rgba(20, 20, 25, 0.95); border: 2px solid #ffaa00;
            padding: 12px; border-radius: 8px; color: white; width: 340px;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; font-size: 12px;
            display: flex; flex-direction: column; gap: 8px; box-shadow: 0 4px 15px rgba(0,0,0,0.6);
            max-height: 90vh; overflow-y: auto; flex-shrink: 0;
        `;

        let title = document.createElement('div');
        title.style.cssText = 'font-weight: bold; color: #ffaa00; font-size: 15px; text-align: center; text-transform: uppercase; letter-spacing: 1px;';
        title.innerText = 'CLICKER (PROLETARUL)';
        uiPanel.appendChild(title);

        let scoreDisplay = document.createElement('div');
        scoreDisplay.id = 'ck-score-display';
        scoreDisplay.style.cssText = 'text-align: center; font-size: 20px; font-weight: bold; color: #ffcc00; padding: 6px; background: #222; border-radius: 6px; border: 1px solid #ffaa00;';
        scoreDisplay.innerText = `Score: ${Math.floor(clickerScore)}`;
        uiPanel.appendChild(scoreDisplay);

        let revInfo = document.createElement('div');
        revInfo.id = 'ck-rev-info';
        revInfo.style.cssText = 'text-align: center; font-size: 10px; color: #ff6666; padding: 4px; background: #1a0505; border-radius: 4px; border: 1px solid #660000;';
        revInfo.innerText = `Revoluții: ${revolutionCount} | Multiplicator: ×${revolutionMultiplier}`;
        uiPanel.appendChild(revInfo);

        let btnRev = document.createElement('button');
        btnRev.id = 'ck-btn-revolution';
        btnRev.style.cssText = 'background: linear-gradient(135deg, #8b0000, #cc0000); color:#ffdd00; border:2px solid #ffdd00; padding:10px 6px; border-radius:6px; cursor:pointer; font-weight:bold; font-size:13px; text-shadow:1px 1px 0 #000; line-height:1.3;';
        btnRev.onclick = () => requestRevolution();
        uiPanel.appendChild(btnRev);

        let upSection = document.createElement('div');
        upSection.style.cssText = 'border-top: 1px solid #444; padding-top: 8px; display: flex; flex-direction: column; gap: 6px;';

        let upHeader = document.createElement('div');
        upHeader.style.cssText = 'font-weight: bold; color: #ff9f1a; font-size: 12px;';
        upHeader.innerText = 'UPGRADE PERMANENT';
        upSection.appendChild(upHeader);

        let btnClickUp = document.createElement('button');
        btnClickUp.id = 'ck-btn-clickup';
        btnClickUp.style.cssText = 'background: #2980b9; color:#fff; border:none; padding:6px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:11px;';
        btnClickUp.onclick = () => {
            let cost = getUpgradeClickCost();
            if (clickerScore >= cost) {
                clickerScore -= cost;
                upgradeClickLevel++;
                stats.upgradesBought++;
                clickValue = 1 + upgradeClickLevel;
                playClick();
                saveScore();
                updateClickerUI();
            }
        };
        upSection.appendChild(btnClickUp);

        let btnVodka = document.createElement('button');
        btnVodka.id = 'ck-btn-vodka';
        btnVodka.style.cssText = 'background: #8e44ad; color:#fff; border:none; padding:6px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:11px;';
        btnVodka.onclick = () => {
            let now = performance.now();
            if (now < vodkaCooldownEnd) return;
            if (clickerScore < VODKA_COST) return;
            clickerScore -= VODKA_COST;
            vodkaActive = true;
            stats.vodkaUsed++;
            vodkaEndTime = now + VODKA_DURATION;
            vodkaCooldownEnd = now + VODKA_COOLDOWN + VODKA_DURATION;
            playClick();
            saveScore();
            updateClickerUI();
        };
        upSection.appendChild(btnVodka);

        let btnLeninBust = document.createElement('button');
        btnLeninBust.id = 'ck-btn-leninbust';
        btnLeninBust.style.cssText = 'background: #c0392b; color:#fff; border:none; padding:6px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:11px;';
        btnLeninBust.onclick = () => {
            if (leninBustOwned) return;
            if (!leninUnlocked) return;
            if (clickerScore < BUST_COST) return;
            clickerScore -= BUST_COST;
            leninBustOwned = true;
            leninBustOnScreen = true;
            playClick();
            triggerLeninBustAchievement();
            saveScore();
            updateClickerUI();
        };
        upSection.appendChild(btnLeninBust);

        uiPanel.appendChild(upSection);

        let craftSection = document.createElement('div');
        craftSection.style.cssText = 'border-top: 1px solid #444; padding-top: 8px; display: flex; flex-direction: column; gap: 6px;';

        let craftHeader = document.createElement('div');
        craftHeader.style.cssText = 'font-weight: bold; color: #00ffcc; font-size: 12px;';
        craftHeader.innerText = 'ECONOMIE PLANIFICATĂ';
        craftSection.appendChild(craftHeader);

        let btnMaterial = document.createElement('button');
        btnMaterial.id = 'ck-btn-material';
        btnMaterial.style.cssText = 'background: #d35400; color:#fff; border:none; padding:6px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:11px;';
        btnMaterial.onclick = () => {
            let now = performance.now();
            if (materialsInQueue >= MATERIAL_QUEUE_LIMIT) return;
            if (now < materialQueueResetTime) return;
            if (clickerScore < MATERIAL_COST) return;
            clickerScore -= MATERIAL_COST;
            fuel += 10;
            materialsInQueue++;
            materialQueueResetTime = now + MATERIAL_COOLDOWN;
            playClick();
            if (materialsInQueue >= MATERIAL_QUEUE_LIMIT) {
                setTimeout(() => { materialsInQueue = 0; }, 15000);
            }
            saveScore();
            updateClickerUI();
        };
        craftSection.appendChild(btnMaterial);

        let btnCraftGen = document.createElement('button');
        btnCraftGen.id = 'ck-btn-craftgen';
        btnCraftGen.style.cssText = 'background: #16a085; color:#fff; border:none; padding:6px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:11px;';
        btnCraftGen.onclick = () => {
            if (fuel < 50) return;
            if (generators >= 1) return;
            fuel -= 50;
            generators++;
            playClick();
            saveScore();
            updateClickerUI();
        };
        craftSection.appendChild(btnCraftGen);

        uiPanel.appendChild(craftSection);

        let planSection = document.createElement('div');
        planSection.style.cssText = 'border-top: 1px solid #444; padding-top: 8px; display: flex; flex-direction: column; gap: 6px;';

        let planHeader = document.createElement('div');
        planHeader.style.cssText = 'font-weight: bold; color: #ff4444; font-size: 12px;';
        planHeader.innerText = 'PLAN CINCINAL (5 MIN)';
        planSection.appendChild(planHeader);

        let planInfo = document.createElement('div');
        planInfo.id = 'ck-plan-info';
        planInfo.style.cssText = 'font-size: 10px; color: #aaa; text-align: center; padding: 2px;';
        planInfo.innerText = 'Îndeplinește planul în 5 minute pentru o recompensă!';
        planSection.appendChild(planInfo);

        let btnPlan = document.createElement('button');
        btnPlan.id = 'ck-btn-plan';
        btnPlan.style.cssText = 'background: #cc0000; color:#fff; border:none; padding:6px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:11px;';
        btnPlan.onclick = () => {
            if (planActive) return;
            if (planCompleted && !planRewardClaimed) {
                claimPlanReward();
            } else if (!planCompleted) {
                startPlan();
                playClick();
                saveScore();
                updateClickerUI();
            }
        };
        planSection.appendChild(btnPlan);

        uiPanel.appendChild(planSection);

        let statsSection = document.createElement('div');
        statsSection.style.cssText = 'border-top: 1px solid #444; padding-top: 8px;';

        let btnStats = document.createElement('button');
        btnStats.id = 'ck-btn-stats';
        btnStats.style.cssText = 'background: #444; color:#fff; border:none; padding:6px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:11px; width:100%;';
        btnStats.innerText = '📊 STATISTICI';
        btnStats.onclick = () => {
            statsMenuOpen = !statsMenuOpen;
            updateClickerUI();
        };
        statsSection.appendChild(btnStats);

        let statsContent = document.createElement('div');
        statsContent.id = 'ck-stats-content';
        statsContent.style.cssText = 'display: none; font-size: 10px; color: #aaa; line-height: 1.8; margin-top: 6px; padding: 8px; background: #111; border-radius: 4px;';
        statsSection.appendChild(statsContent);

        uiPanel.appendChild(statsSection);

        let musicSection = document.createElement('div');
        musicSection.style.cssText = 'border-top: 1px solid #444; padding-top: 8px;';

        let btnMusic = document.createElement('button');
        btnMusic.id = 'ck-btn-music';
        btnMusic.style.cssText = 'background: #2c3e50; color:#fff; border:none; padding:6px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:11px; width:100%;';
        btnMusic.innerText = '🎵 MUZICĂ';
        btnMusic.onclick = () => {
            musicMenuOpen = !musicMenuOpen;
            updateClickerUI();
        };
        musicSection.appendChild(btnMusic);

        let musicContent = document.createElement('div');
        musicContent.id = 'ck-music-content';
        musicContent.style.cssText = 'display: none; margin-top: 6px; padding: 8px; background: #111; border-radius: 4px;';

        let volLabel = document.createElement('div');
        volLabel.style.cssText = 'font-size: 10px; color: #aaa; margin-bottom: 4px;';
        volLabel.innerText = `Volum: ${Math.floor(masterVolume * 100)}%`;
        musicContent.appendChild(volLabel);

        let volSlider = document.createElement('input');
        volSlider.type = 'range';
        volSlider.min = '0';
        volSlider.max = '100';
        volSlider.value = String(Math.floor(masterVolume * 100));
        volSlider.style.cssText = 'width: 100%; margin-bottom: 8px; cursor: pointer;';
        volSlider.oninput = () => {
            masterVolume = parseInt(volSlider.value) / 100;
            if (musicAudio) musicAudio.volume = masterVolume;
            volLabel.innerText = `Volum: ${volSlider.value}%`;
            saveScore();
        };
        musicContent.appendChild(volSlider);

        let musicList = document.createElement('div');
        musicList.id = 'ck-music-list';
        musicContent.appendChild(musicList);

        musicSection.appendChild(musicContent);
        uiPanel.appendChild(musicSection);

        let statusDiv = document.createElement('div');
        statusDiv.id = 'ck-status';
        statusDiv.style.cssText = 'font-size: 10px; color: #aaa; line-height: 1.5; border-top: 1px solid #444; padding-top: 6px;';
        uiPanel.appendChild(statusDiv);

        let btnBack = document.createElement('button');
        btnBack.innerText = 'Înapoi la meniu';
        btnBack.style.cssText = 'background:#555; color:#fff; border:none; padding:6px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:12px; margin-top:4px;';
        btnBack.onclick = () => { if (typeof window.backToMain === 'function') window.backToMain(); };
        uiPanel.appendChild(btnBack);

        if (container) container.appendChild(uiPanel);
        else document.body.appendChild(uiPanel);

        renderMusicList();
        updateClickerUI();
    }

    // ==================== LISTA DE MELODII ====================
    let musicListSig = '';

    function getMusicSig() {
        return ownedTracks.join(',') + '|' + currentTrackId + '|' +
            TRACKS.map(t => (!ownedTracks.includes(t.id) && clickerScore >= t.cost) ? 1 : 0).join('');
    }

    function renderMusicList() {
        const box = document.getElementById('ck-music-list');
        if (!box) return;
        box.innerHTML = '';
        TRACKS.forEach(track => {
            let row = document.createElement('div');
            row.style.cssText = 'display: flex; justify-content: space-between; align-items: center; padding: 3px 0; border-bottom: 1px solid #222;';

            let name = document.createElement('span');
            name.style.cssText = 'font-size: 10px; color: #ccc; flex: 1;';
            name.innerText = track.name;
            row.appendChild(name);

            let btn = document.createElement('button');
            btn.style.cssText = 'font-size: 9px; padding: 3px 6px; border-radius: 3px; border: none; cursor: pointer; font-weight: bold; margin-left: 4px; color: #fff;';

            if (ownedTracks.includes(track.id)) {
                if (currentTrackId === track.id) {
                    btn.innerText = '▶ ACTIV';
                    btn.style.background = '#27ae60';
                    btn.style.cursor = 'default';
                } else {
                    btn.innerText = 'REDĂ';
                    btn.style.background = '#2980b9';
                    btn.onclick = () => buyTrack(track.id);
                }
            } else {
                const canBuy = clickerScore >= track.cost;
                btn.innerText = `🔒 ${track.cost}`;
                btn.style.background = '#8e44ad';
                btn.style.opacity = canBuy ? 1 : 0.5;
                btn.onclick = () => buyTrack(track.id);
            }
            row.appendChild(btn);
            box.appendChild(row);
        });
        musicListSig = getMusicSig();
    }

    function updateClickerUI() {
        if (!uiPanel) return;
        const sd = document.getElementById('ck-score-display');
        if (sd) sd.innerText = `Score: ${Math.floor(clickerScore)}`;

        const revInfo = document.getElementById('ck-rev-info');
        if (revInfo) revInfo.innerText = `☭ Revoluții: ${revolutionCount} | Multiplicator: ×${revolutionMultiplier}`;

        const b = (id) => document.getElementById(id);

        const rb = b('ck-btn-revolution');
        if (rb) {
            const nowR = performance.now();
            if (revolutionCount >= 70) {
                rb.innerText = '☭ URSS A CĂZUT (1922–1991)\nNu mai poți face revoluții.';
                rb.disabled = true;
                rb.style.opacity = 0.6;
                rb.style.background = 'linear-gradient(135deg, #333, #555)';
                rb.style.color = '#aaa';
            } else if (revoltSceneActive) {
                rb.innerText = '☭ REVOLUȚIA ESTE ÎN CURS...';
                rb.disabled = true;
                rb.style.opacity = 0.7;
            } else if (clickerScore >= getRevolutionScore()) {
                rb.disabled = false;
                rb.style.opacity = 1;
                if (nowR < revolutionConfirmUntil) {
                    rb.innerText = '⚠ SIGUR? Apasă încă o dată!\n(scorul se resetează, multiplicator ×' + multiplierForRevolutions(revolutionCount + 1) + ')';
                    rb.style.background = 'linear-gradient(135deg, #ffdd00, #ff9900)';
                    rb.style.color = '#7a0000';
                } else {
                    rb.innerText = '☭ FĂ REVOLUȚIA ☭\n(multiplicator ×' + revolutionMultiplier + ' → ×' + multiplierForRevolutions(revolutionCount + 1) + ')';
                    rb.style.background = 'linear-gradient(135deg, #8b0000, #cc0000)';
                    rb.style.color = '#ffdd00';
                }
            } else {
                const pct = Math.floor(Math.min(100, (clickerScore / getRevolutionScore()) * 100));
                rb.innerText = `☭ Revoluție: ${Math.floor(clickerScore)} / ${getRevolutionScore()} (${pct}%)`;
                rb.disabled = true;
                rb.style.opacity = 0.45;
                rb.style.background = 'linear-gradient(135deg, #8b0000, #cc0000)';
                rb.style.color = '#ffdd00';
            }
            rb.style.whiteSpace = 'pre-line';
        }

        if (getMusicSig() !== musicListSig) renderMusicList();
        if (b('ck-btn-clickup')) {
            let cost = getUpgradeClickCost();
            b('ck-btn-clickup').innerText = `+Click Value (Niv. ${upgradeClickLevel}) - ${cost} score`;
            b('ck-btn-clickup').disabled = clickerScore < cost;
            b('ck-btn-clickup').style.opacity = clickerScore < cost ? 0.5 : 1;
        }
        if (b('ck-btn-vodka')) {
            let now = performance.now();
            if (now < vodkaCooldownEnd) {
                b('ck-btn-vodka').innerText = `Vodka (cooldown ${Math.ceil((vodkaCooldownEnd - now)/1000)}s)`;
                b('ck-btn-vodka').disabled = true;
                b('ck-btn-vodka').style.opacity = 0.5;
            } else if (vodkaActive) {
                b('ck-btn-vodka').innerText = `Vodka ACTIVĂ (${Math.ceil((vodkaEndTime - now)/1000)}s)`;
                b('ck-btn-vodka').disabled = true;
                b('ck-btn-vodka').style.opacity = 0.7;
            } else {
                b('ck-btn-vodka').innerText = `Vodka - ${VODKA_COST} (boost 10s)`;
                b('ck-btn-vodka').disabled = clickerScore < VODKA_COST;
                b('ck-btn-vodka').style.opacity = clickerScore < VODKA_COST ? 0.5 : 1;
            }
        }
        if (b('ck-btn-leninbust')) {
            if (leninBustOwned) {
                b('ck-btn-leninbust').innerText = 'Lenin Bust - DEȚINUT';
                b('ck-btn-leninbust').disabled = true;
                b('ck-btn-leninbust').style.opacity = 0.5;
            } else if (!leninUnlocked) {
                b('ck-btn-leninbust').innerText = `Lenin Bust - (necesită Lenin la ${getLeninScore()})`;
                b('ck-btn-leninbust').disabled = true;
                b('ck-btn-leninbust').style.opacity = 0.5;
            } else {
                b('ck-btn-leninbust').innerText = `Lenin Bust - ${BUST_COST} score (apasă-l: boost ×${BUST_BOOST_MULT})`;
                b('ck-btn-leninbust').disabled = clickerScore < BUST_COST;
                b('ck-btn-leninbust').style.opacity = clickerScore < BUST_COST ? 0.5 : 1;
            }
        }
        if (b('ck-btn-material')) {
            let now = performance.now();
            if (materialsInQueue >= MATERIAL_QUEUE_LIMIT) {
                b('ck-btn-material').innerText = 'Coadă plină! (max 5)';
                b('ck-btn-material').disabled = true;
                b('ck-btn-material').style.opacity = 0.5;
            } else if (now < materialQueueResetTime) {
                b('ck-btn-material').innerText = `Colectiv obosit (${Math.ceil((materialQueueResetTime - now)/1000)}s)`;
                b('ck-btn-material').disabled = true;
                b('ck-btn-material').style.opacity = 0.5;
            } else {
                b('ck-btn-material').innerText = `Cumpără combustibil - ${MATERIAL_COST} (${materialsInQueue}/5)`;
                b('ck-btn-material').disabled = clickerScore < MATERIAL_COST;
                b('ck-btn-material').style.opacity = clickerScore < MATERIAL_COST ? 0.5 : 1;
            }
        }
        if (b('ck-btn-craftgen')) {
            if (generators >= 1) {
                b('ck-btn-craftgen').innerText = 'Generator - DEȚINUT (max 1)';
                b('ck-btn-craftgen').disabled = true;
                b('ck-btn-craftgen').style.opacity = 0.5;
            } else {
                b('ck-btn-craftgen').innerText = `Craft Generator (50 combustibil)`;
                b('ck-btn-craftgen').disabled = fuel < 50;
                b('ck-btn-craftgen').style.opacity = fuel < 50 ? 0.5 : 1;
            }
        }

        if (b('ck-btn-plan')) {
            let now = performance.now();
            if (planCompleted && !planRewardClaimed) {
                b('ck-btn-plan').innerText = `🎁 RIDICĂ RECOMPENSA (+${PLAN_REWARD})`;
                b('ck-btn-plan').disabled = false;
                b('ck-btn-plan').style.opacity = 1;
                b('ck-btn-plan').style.background = '#27ae60';
            } else if (planCompleted && planRewardClaimed) {
                b('ck-btn-plan').innerText = '✅ PLAN ÎNDEPLINIT';
                b('ck-btn-plan').disabled = true;
                b('ck-btn-plan').style.opacity = 0.5;
                b('ck-btn-plan').style.background = '#444';
            } else if (planActive) {
                let remaining = Math.max(0, PLAN_DURATION - (now - planStartTime));
                let mins = Math.floor(remaining / 60000);
                let secs = Math.floor((remaining % 60000) / 1000);
                b('ck-btn-plan').innerText = `⏳ Plan în desfășurare: ${mins}:${secs.toString().padStart(2, '0')}`;
                b('ck-btn-plan').disabled = true;
                b('ck-btn-plan').style.opacity = 0.7;
                b('ck-btn-plan').style.background = '#cc0000';
            } else {
                b('ck-btn-plan').innerText = '🚩 ÎNCEPE PLANUL CINCINAL (5 MIN)';
                b('ck-btn-plan').disabled = false;
                b('ck-btn-plan').style.opacity = 1;
                b('ck-btn-plan').style.background = '#cc0000';
            }
        }

        if (b('ck-plan-info')) {
            if (planActive) {
                b('ck-plan-info').innerText = 'Planifică producția! 5 minute pentru glorie!';
            } else if (planCompleted && !planRewardClaimed) {
                b('ck-plan-info').innerText = 'Plan îndeplinit! Ridică-ți recompensa!';
            } else if (planCompleted && planRewardClaimed) {
                b('ck-plan-info').innerText = 'Plan îndeplinit cu succes, tovarășe!';
            } else {
                b('ck-plan-info').innerText = 'Îndeplinește planul în 5 minute pentru o recompensă!';
            }
        }

        let statsContent = document.getElementById('ck-stats-content');
        if (statsContent) {
            statsContent.style.display = statsMenuOpen ? 'block' : 'none';
            if (statsMenuOpen) {
                const row = (label, val, color) => `<div>${label}: <b style="color:${color}">${val}</b></div>`;
                const head = (t) => `<div style="color:#ff9f1a; font-weight:bold; margin-top:6px; border-bottom:1px solid #333;">${t}</div>`;
                const fastest = stats.fastestRevolutionMs > 0 ? formatTime(stats.fastestRevolutionMs) : '—';
                statsContent.innerHTML =
                    head('👆 CLICKURI') +
                    row('Clickuri totale', stats.totalClicks, '#00ffcc') +
                    row('Cele mai multe clickuri / secundă', stats.bestCPS, '#00ffcc') +
                    row('Cea mai mare valoare / click', stats.bestClickValue, '#ffcc00') +
                    head('⭐ SCOR') +
                    row('Scor total câștigat', stats.totalScoreEarned, '#ffdd00') +
                    row('Scor maxim atins (într-o rundă)', stats.highestScore, '#ffdd00') +
                    row('Scor produs de generator', stats.generatorScore, '#16a085') +
                    head('☭ REVOLUȚII') +
                    row('Revoluții', stats.revolutions + ' / ' + MAX_REVOLUTIONS, '#ff4444') +
                    row('Multiplicator curent', '×' + revolutionMultiplier, '#ff6666') +
                    row('Cea mai rapidă revoluție', fastest, '#ff9999') +
                    head('🛒 ACȚIUNI') +
                    row('Puya prinși', stats.puyaCaught, '#ffcc00') +
                    row('Dolari atinși (capcană)', stats.dolariClicked, '#2ecc71') +
                    row('Upgrade-uri cumpărate', stats.upgradesBought, '#2980b9') +
                    row('Vodka folosită', stats.vodkaUsed, '#8e44ad') +
                    row('Boost-uri Bust Lenin', stats.bustBoosts, '#c0392b') +
                    row('Combustibil utilizat', stats.fuelUsed, '#ffaa00') +
                    row('Planuri cincinale îndeplinite', stats.plansCompleted, '#cc0000') +
                    row('Melodii deținute', ownedTracks.length + ' / ' + TRACKS.length, '#3498db') +
                    head('⏱️ TIMP') +
                    row('Timp jucat', formatTime(stats.playTime), '#ccc');
            }
        }

        let musicContent = document.getElementById('ck-music-content');
        if (musicContent) {
            musicContent.style.display = musicMenuOpen ? 'block' : 'none';
        }

        const st = document.getElementById('ck-status');
        if (st) {
            const charStatus = revolutionCount >= 70
                ? '⚰️ URSS A CĂZUT — nu mai poți face revoluții'
                : (clickerScore >= getRevolutionScore()
                    ? '☭ REVOLUȚIE GATA!'
                    : (clickerScore >= getStalinScore()
                        ? '☭ Iosif Vissarionovici Stalin!'
                        : (clickerScore >= getLeninScore()
                            ? '☭ Vladimir Ilici Lenin!'
                            : (clickerScore >= getBolshevikScore()
                                ? '☭ Boykisser Bolșevic!'
                                : (clickerScore >= getEpikPuyaScore()
                                    ? '💪 Epik Puya!'
                                    : (clickerScore >= getCommunistScore()
                                        ? '☭ Puya Comunist!'
                                        : (clickerScore >= getProletarScore()
                                            ? '🔨 Puya Proletar!'
                                            : '🌱 Puya')))))));
            st.innerHTML = `
                Combustibil: <b style="color:#ffaa00">${fuel}</b> | Generator: <b style="color:#00ffcc">${generators}/1</b>${generators > 0 ? ` (+${getGeneratorGain()} / combustibil)` : ''}<br>
                Click Value: <b style="color:#ffcc00">${getCharacterClickValue()}</b> (${getCharacterName()} ×${getCharacterMultiplier()})${vodkaActive ? ' VODKA×5' : ''}${bustBoostActive ? ' BUST×' + BUST_BOOST_MULT : ''}${revolutionMultiplier > 1 ? ' REV×' + revolutionMultiplier : ''}<br>
                Puya care cade: <b style="color:#ffcc00">+${getFallingBonus()}</b> (upgrade ×${getFallingUpgradeMultiplier().toFixed(1)}, personaj ×${getFallingMultiplier().toFixed(1)})<br>
                ${charStatus}
            `;
        }
    }

    // ==================== UPDATE ====================
    let lastFrameTime = 0;

    function updateClicker(dt) {
        if (cutsceneActive) return;
        if (revoltSceneActive) {
            updateRevolution(performance.now());
            updateClickerUI();
            return;
        }
        let now = performance.now();

        stats.playTime += dt;
        lastFrameTime = now;

        if (vodkaActive && now >= vodkaEndTime) vodkaActive = false;
        if (bustBoostActive && now >= bustBoostEnd) bustBoostActive = false;

        if (generators > 0 && fuel > 0) {
            generatorAccumulator += dt;
            if (generatorAccumulator >= 2000) {
                generatorAccumulator = 0;
                fuel--;
                stats.fuelUsed++;
                let gain = getGeneratorGain();
                addScore(gain, 'gen');
                checkMilestones();
            }
        }

        checkPlan(now);

        fallingSpawnTimer += dt;
        if (fallingSpawnTimer >= 3500 && fallingItems.length < 3) {
            fallingSpawnTimer = 0;
            spawnFallingItem();
        }

        for (let i = fallingItems.length - 1; i >= 0; i--) {
            let it = fallingItems[i];
            it.y += it.speed;
            it.rot += it.rotSpeed;
            if (it.y > canvas.height + 50) fallingItems.splice(i, 1);
        }

        for (let i = particles.length - 1; i >= 0; i--) {
            let p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.15;
            if (now - p.bornAt >= p.life) particles.splice(i, 1);
        }

        updateClickerUI();
        checkMilestones();
    }

    // ==================== DRAW ====================
    function drawClicker() {
        if (revoltSceneActive) {
            drawRevolution();
            return;
        }

        let bg = imgs[bgIndex === 2 ? 'bg2' : 'bg1'];
        if (bg.complete && bg.naturalWidth !== 0) {
            ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        } else {
            ctx.fillStyle = '#1a1a1a';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        computeCharacterPosition();

        if (generators > 0) {
            let g = getGeneratorRect();
            if (imgs.generator.complete && imgs.generator.naturalWidth !== 0) {
                ctx.drawImage(imgs.generator, g.x, g.y, g.size, g.size);
            } else {
                ctx.fillStyle = '#16a085';
                ctx.fillRect(g.x, g.y, g.size, g.size);
            }
            ctx.strokeStyle = '#00ffcc';
            ctx.lineWidth = 3;
            ctx.strokeRect(g.x, g.y, g.size, g.size);
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(g.x, g.y + g.size - 22, g.size, 22);
            ctx.fillStyle = '#ffaa00';
            ctx.font = 'bold 13px Segoe UI';
            ctx.textAlign = 'center';
            ctx.fillText(`FUEL: ${fuel}`, g.x + g.size/2, g.y + g.size - 6);
            ctx.textAlign = 'left';
        }

        let charType = getCharacterType();
        let charImg = imgs[charType];
        if (charImg && charImg.complete && charImg.naturalWidth !== 0) {
            if (charType === 'lenin') {
                ctx.save();
                ctx.shadowBlur = 30;
                ctx.shadowColor = '#ff3333';
                ctx.drawImage(charImg, CHARACTER.x, CHARACTER.y, CHARACTER.size, CHARACTER.size);
                ctx.restore();
            } else if (charType === 'stalin') {
                ctx.save();
                ctx.shadowBlur = 35;
                ctx.shadowColor = '#ffcc00';
                ctx.drawImage(charImg, CHARACTER.x, CHARACTER.y, CHARACTER.size, CHARACTER.size);
                ctx.restore();
            } else {
                ctx.drawImage(charImg, CHARACTER.x, CHARACTER.y, CHARACTER.size, CHARACTER.size);
            }
        } else {
            ctx.fillStyle = '#e74c3c';
            ctx.fillRect(CHARACTER.x, CHARACTER.y, CHARACTER.size, CHARACTER.size);
        }
        ctx.strokeStyle = charType === 'stalin' ? '#ffcc00' : (charType === 'lenin' ? '#ff3333' : '#ffaa00');
        ctx.lineWidth = 3;
        ctx.strokeRect(CHARACTER.x, CHARACTER.y, CHARACTER.size, CHARACTER.size);

        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(CHARACTER.x, CHARACTER.y + CHARACTER.size + 4, CHARACTER.size, 26);
        ctx.fillStyle = '#ffcc00';
        ctx.font = 'bold 14px Segoe UI';
        ctx.textAlign = 'center';
        ctx.fillText(getCharacterName(), CHARACTER.x + CHARACTER.size/2, CHARACTER.y + CHARACTER.size + 22);
        ctx.textAlign = 'left';

        if (leninBustOwned && leninBustOnScreen) {
            let b = getLeninBustRect();
            if (imgs.leninBust.complete && imgs.leninBust.naturalWidth !== 0) {
                ctx.drawImage(imgs.leninBust, b.x, b.y, b.size, b.size);
            } else {
                ctx.fillStyle = '#c0392b';
                ctx.fillRect(b.x, b.y, b.size, b.size);
            }
            let nowD = performance.now();
            ctx.strokeStyle = bustBoostActive ? '#ffd700' : '#ff3333';
            ctx.lineWidth = bustBoostActive ? 5 : 3;
            ctx.strokeRect(b.x, b.y, b.size, b.size);
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(b.x, b.y + b.size - 22, b.size, 22);
            ctx.fillStyle = '#ffcc00';
            ctx.font = 'bold 13px Segoe UI';
            ctx.textAlign = 'center';
            let bustLabel;
            if (bustBoostActive) bustLabel = `BOOST x${BUST_BOOST_MULT} - ${Math.ceil((bustBoostEnd - nowD) / 1000)}s`;
            else if (nowD < bustBoostCooldownEnd) bustLabel = `Cooldown ${Math.ceil((bustBoostCooldownEnd - nowD) / 1000)}s`;
            else bustLabel = `APASĂ: BOOST x${BUST_BOOST_MULT}`;
            ctx.fillText(bustLabel, b.x + b.size/2, b.y + b.size - 6);
            ctx.textAlign = 'left';
        }

        fallingItems.forEach(it => {
            ctx.save();
            ctx.translate(it.x + it.size/2, it.y + it.size/2);
            ctx.rotate(it.rot);
            if (it.img && it.img.complete && it.img.naturalWidth !== 0) {
                ctx.drawImage(it.img, -it.size/2, -it.size/2, it.size, it.size);
            } else {
                ctx.fillStyle = it.type === 'dolari' ? '#2ecc71' : '#e74c3c';
                ctx.fillRect(-it.size/2, -it.size/2, it.size, it.size);
            }
            ctx.restore();
        });

        particles.forEach(p => {
            let age = performance.now() - p.bornAt;
            let alpha = Math.max(0, 1 - age / p.life);
            ctx.globalAlpha = alpha;
            if (p.kind === 'star') { ctx.fillStyle = '#ff3333'; drawStar(p.x, p.y, 5, p.size/2, p.size/4); }
            else if (p.kind === 'heart') { ctx.fillStyle = '#ff0055'; drawHeart(p.x, p.y, p.size); }
            else if (p.kind === 'red') { ctx.fillStyle = '#ff0000'; ctx.fillRect(p.x, p.y, p.size/2, p.size/2); }
            ctx.globalAlpha = 1;
        });

        if (vodkaActive) {
            ctx.fillStyle = 'rgba(255,170,0,0.12)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#ffaa00';
            ctx.font = 'bold 26px Segoe UI';
            ctx.fillText(`VODKA x${VODKA_MULTIPLIER}!`, 30, 50);
        }

        if (canRevolt()) {
            ctx.fillStyle = 'rgba(255,0,0,0.3)';
            ctx.fillRect(0, 0, canvas.width, 50);
            ctx.fillStyle = '#ffdd00';
            ctx.font = 'bold 22px Segoe UI';
            ctx.textAlign = 'center';
            ctx.fillText('☭ REVOLUȚIE DISPONIBILĂ! ☭', canvas.width/2, 33);

            const rb = getRevolutionButtonRect();
            const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 250);
            const confirming = performance.now() < revolutionConfirmUntil;
            ctx.fillStyle = confirming ? '#ffcc00' : `rgba(${150 + Math.floor(pulse * 80)}, 0, 0, 0.95)`;
            ctx.fillRect(rb.x, rb.y, rb.w, rb.h);
            ctx.strokeStyle = '#ffdd00';
            ctx.lineWidth = 3;
            ctx.strokeRect(rb.x, rb.y, rb.w, rb.h);
            ctx.fillStyle = confirming ? '#7a0000' : '#ffdd00';
            ctx.font = 'bold 20px Segoe UI';
            ctx.fillText(confirming ? '⚠ SIGUR? APASĂ ÎNCĂ O DATĂ' : '☭ FĂ REVOLUȚIA ☭', rb.x + rb.w / 2, rb.y + 35);
            ctx.textAlign = 'left';
        }

        if (revolutionCount >= 70) {
            ctx.fillStyle = 'rgba(50, 50, 50, 0.7)';
            ctx.fillRect(0, 0, canvas.width, 50);
            ctx.fillStyle = '#aaa';
            ctx.font = 'bold 22px Segoe UI';
            ctx.textAlign = 'center';
            ctx.fillText('⚰️ URSS (1922–1991) — Sfârșitul unei ere', canvas.width/2, 33);
            ctx.textAlign = 'left';
        }
    }

    function drawStar(cx, cy, spikes, outer, inner, rotate) {
        let rot = Math.PI / 2 * 3 + (rotate || 0), step = Math.PI / spikes;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(rot) * outer, cy + Math.sin(rot) * outer);
        for (let i = 0; i < spikes; i++) {
            ctx.lineTo(cx + Math.cos(rot) * outer, cy + Math.sin(rot) * outer);
            rot += step;
            ctx.lineTo(cx + Math.cos(rot) * inner, cy + Math.sin(rot) * inner);
            rot += step;
        }
        ctx.closePath();
        ctx.fill();
    }

    function drawHeart(cx, cy, size) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + size/4);
        ctx.bezierCurveTo(cx, cy, cx - size/2, cy, cx - size/2, cy + size/4);
        ctx.bezierCurveTo(cx - size/2, cy + size/2, cx, cy + size*0.75, cx, cy + size);
        ctx.bezierCurveTo(cx, cy + size*0.75, cx + size/2, cy + size/2, cx + size/2, cy + size/4);
        ctx.bezierCurveTo(cx + size/2, cy, cx, cy, cx, cy + size/4);
        ctx.fill();
    }

    // ==================== EVENIMENTE ====================
    function onCanvasClick(e) {
        if (currentMode !== 'CLICKER') return;
        const rect = canvas.getBoundingClientRect();
        const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
        const my = (e.clientY - rect.top) * (canvas.height / rect.height);
        handleClickerClick(mx, my);
    }

    function onCanvasTouch(e) {
        if (currentMode !== 'CLICKER') return;
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        for (let t of e.changedTouches) {
            const mx = (t.clientX - rect.left) * (canvas.width / rect.width);
            const my = (t.clientY - rect.top) * (canvas.height / rect.height);
            handleClickerClick(mx, my);
        }
    }

    // ==================== INIT ====================
    window.startClickerMode = function() {
        if (typeof hideAllMenus === 'function') hideAllMenus();
        if (typeof stopMenuMusic === 'function') stopMenuMusic();
        if (typeof window.stopTetrisMusic === 'function') window.stopTetrisMusic();

        currentMode = 'CLICKER';
        gameActive = true;
        loadScore();
        initMusicAudio();
        fallingItems = [];
        particles = [];
        vodkaActive = false;
        vodkaCooldownEnd = 0;
        leninBustOnScreen = leninBustOwned;
        bustBoostActive = false;
        bustBoostEnd = 0;
        bustBoostCooldownEnd = 0;
        materialsInQueue = 0;
        materialQueueResetTime = 0;
        fallingSpawnTimer = 0;
        generatorAccumulator = 0;
        bgIndex = clickerScore >= getCapitalismScore() ? 2 : 1;
        lastCharRank = getCharacterRank();
        revoltSceneActive = false;
        revolutionConfirmUntil = 0;
        cpsClicks = [];
        musicListSig = '';
        updateClickerMusic(true);

        setTimeout(() => {
            if (clickerScore >= getBolshevikScore() && !boykisserBolshevikUnlocked) triggerBoykisserAchievement();
            if (clickerScore >= getLeninScore() && !leninUnlocked) triggerLeninAchievement();
            if (clickerScore >= getStalinScore() && !stalinUnlocked) triggerStalinAchievement();
            checkRevolution();
        }, 500);

        createClickerUI();

        canvas.addEventListener('click', onCanvasClick);
        canvas.addEventListener('touchstart', onCanvasTouch, { passive: false });

        let lastTime = performance.now();

        function loop(now) {
            if (currentMode !== 'CLICKER') {
                canvas.removeEventListener('click', onCanvasClick);
                canvas.removeEventListener('touchstart', onCanvasTouch);
                let ui = document.getElementById('clicker-ui');
                if (ui) ui.remove();
                stopClickerMusic();
                saveScore();
                return;
            }
            let dt = now - lastTime;
            lastTime = now;
            if (dt > 200) dt = 200;
            updateClicker(dt);
            updateClickerMusic(false);
            drawClicker();
            requestAnimationFrame(loop);
        }
        requestAnimationFrame(loop);
    };
})();