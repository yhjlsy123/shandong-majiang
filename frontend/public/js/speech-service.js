/**
 * 山东麻将 - 语音朗读服务
 * 使用 Web Speech API 实现游戏事件语音播报
 */

class SpeechTTSService {
    constructor() {
        this.synthesis = window.speechSynthesis || null;
        this.voices = [];
        this.currentVoice = null;
        this.isEnabled = true;
        this.rate = 1.0;
        this.pitch = 1.0;
        this.volume = 1.0;
        this.lang = 'zh-CN';
        
        this.init();
    }

    init() {
        if (!this.synthesis) {
            console.warn('⚠️ 浏览器不支持 Web Speech API，语音朗读功能不可用');
            this.isEnabled = false;
            return;
        }

        this.loadVoices();

        if (speechSynthesis.onvoiceschanged !== undefined) {
            speechSynthesis.onvoiceschanged = () => this.loadVoices();
        }

        console.log('🎤 语音朗读服务初始化完成');
    }

    loadVoices() {
        this.voices = speechSynthesis.getVoices();
        const chineseVoice = this.voices.find(voice =>
            voice.lang.includes('zh') || voice.lang.includes('cmn')
        );
        this.currentVoice = chineseVoice || this.voices[0];
    }

    setEnabled(enabled) {
        this.isEnabled = enabled;
        if (!enabled) this.cancel();
    }

    speak(text, options = {}) {
        if (!this.isEnabled || !this.synthesis || !text) return;
        
        speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        
        if (this.currentVoice) utterance.voice = this.currentVoice;
        utterance.lang = this.lang;
        utterance.rate = options.rate || this.rate;
        utterance.pitch = options.pitch || this.pitch;
        utterance.volume = options.volume || this.volume;

        utterance.onstart = () => console.log(`🎤 开始朗读: "${text}"`);
        utterance.onerror = (e) => console.error('❌ 语音朗读错误:', e.error);

        speechSynthesis.speak(utterance);
    }

    cancel() {
        if (this.synthesis) speechSynthesis.cancel();
    }

    getCardName(card) {
        const suitNames = { 'wan': '万', 'tong': '筒', 'feng': '条' };
        const suitName = suitNames[card.suit] || '';
        const ranks = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
        const rankName = ranks[card.rank - 1] || String(card.rank);
        return `${rankName}${suitName}`;
    }

    announcePlayCard(card, playerName) {
        this.speak(`${playerName}打出, ${this.getCardName(card)}`);
    }

    announcePeng(playerName) {
        this.speak(`${playerName}碰！`);
    }

    announceGang(playerName, isMingGang = true) {
        this.speak(`${playerName}${isMingGang ? '明杠' : '暗杠'}！`);
    }

    announceChi(playerName) {
        this.speak(`${playerName}吃！`);
    }

    announceHu(playerName) {
        this.speak(`${playerName}胡牌了！`, { rate: 1.1 });
    }

    announceSelfDraw(playerName) {
        this.speak(`${playerName}自摸！`);
    }

    announceDrawTile(playerName) {
        this.speak(`${playerName}摸牌`);
    }

    announceGameStart() {
        this.speak('游戏开始！');
    }

    announceRound(roundNumber) {
        this.speak(`第 ${roundNumber} 轮`);
    }

    announceBanker(playerName) {
        this.speak(`庄家是 ${playerName}`);
    }

    announceDraw() {
        this.speak('流局！');
    }

    test() {
        const phrases = ['欢迎来到山东麻将！', '碰！', '杠！', '胡牌了！'];
        let index = 0;
        const speakNext = () => {
            if (index < phrases.length) {
                this.speak(phrases[index]);
                index++;
                setTimeout(speakNext, 2000);
            }
        };
        speakNext();
    }
}

window.speechTTSService = new SpeechTTSService();
