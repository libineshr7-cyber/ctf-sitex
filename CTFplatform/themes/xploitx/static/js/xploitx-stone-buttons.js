/**
 * XploitxCTF Realistic HD Infinity Stones Track Selector
 * Lightweight controller for HD Image-based Stone Buttons with dynamic glowing auras and filtering
 */

(function () {
  'use strict';

  // Warzone Combat Sector definitions (7 final domains)
  const STONES_DATA = [
    {
      id: 'osint',
      route: '/osint',
      emblem: '/themes/xploitx/static/img/sectors/sector-osint.jpg',
      name: 'OSINT',
      fullName: 'Open Source Intelligence',
      colorCss: '#ff8c24',
      glowCss: 'rgba(255, 140, 36, 0.85)',
      categories: ['osint', 'recon', 'intel', 'geo', 'social'],
      desc: 'Information Gathering & Digital Footprinting'
    },
    {
      id: 'stego',
      route: '/steganography',
      emblem: '/themes/xploitx/static/img/sectors/sector-stego.jpg',
      name: 'STEGANOGRAPHY',
      fullName: 'Steganography',
      colorCss: '#e63946',
      glowCss: 'rgba(230, 57, 70, 0.9)',
      categories: ['stego', 'steganography', 'audio', 'image', 'lsb', 'hidden'],
      desc: 'Hidden Secrets in Pixels, Audio Waves & Data Containers'
    },
    {
      id: 'crypto',
      route: '/cryptography',
      emblem: '/themes/xploitx/static/img/sectors/sector-crypto.jpg',
      name: 'CRYPTOGRAPHY',
      fullName: 'Cryptography',
      colorCss: '#ff5a1f',
      glowCss: 'rgba(255, 90, 31, 0.9)',
      categories: ['crypto', 'cryptography', 'rsa', 'cipher', 'aes', 'hashes'],
      desc: 'Mathematical Ciphers, Asymmetric Math & Key Attacks'
    },
    {
      id: 'forensics',
      route: '/digital-forensics',
      emblem: '/themes/xploitx/static/img/sectors/sector-forensics.jpg',
      name: 'DIGITAL FORENSICS',
      fullName: 'Digital Forensics',
      colorCss: '#ffd166',
      glowCss: 'rgba(255, 209, 102, 0.85)',
      categories: ['forensic', 'forensics', 'digital forensics', 'memory', 'disk', 'evidence'],
      desc: 'Memory Imaging, Disk Artifacts & Incident Investigation'
    },
    {
      id: 'networking',
      route: '/networking',
      emblem: '/themes/xploitx/static/img/sectors/sector-uav.jpg',
      name: 'NETWORKING',
      fullName: 'Networking',
      colorCss: '#38bdf8',
      glowCss: 'rgba(56, 189, 248, 0.9)',
      categories: ['network', 'networking', 'pcap', 'wireshark', 'packet', 'tcp', 'dns'],
      desc: 'Packet Captures, Protocol Analysis & Network Traffic Ops'
    },
    {
      id: 'web',
      route: '/web',
      emblem: '/themes/xploitx/static/img/sectors/sector-specops.jpg',
      name: 'WEB',
      fullName: 'Web Exploitation',
      colorCss: '#ff5500',
      glowCss: 'rgba(255, 85, 0, 0.9)',
      categories: ['web', 'http', 'api', 'xss', 'sqli', 'ssrf'],
      desc: 'Web Application Exploitation, APIs & Server-Side Attacks'
    },
    {
      id: 'pwn_misc',
      route: '/pwn-misc',
      emblem: '/themes/xploitx/static/img/sectors/sector-reverse.jpg',
      name: 'PWN-MISC',
      fullName: 'Pwn & Miscellaneous',
      colorCss: '#38e54d',
      glowCss: 'rgba(56, 229, 77, 0.85)',
      categories: ['pwn-misc', 'pwn', 'misc', 'miscellaneous', 'binary', 'exploit', 'jail'],
      desc: 'Binary Exploitation, Memory Corruption & Miscellaneous Ops'
    }
  ];

  window.XploitxStones = {
    data: STONES_DATA,
    activeStone: null,
    activeSubTrack: 'ALL',

    init() {
      const domainFromServer = (window.XPLOITX_ACTIVE_DOMAIN || '').trim();
      const pathMatch = STONES_DATA.find(s => window.location.pathname === s.route);
      const initialDomain = domainFromServer || (pathMatch ? pathMatch.id : '');

      if (initialDomain) {
        this.activateDomain(initialDomain);
      } else {
        this.updateHoverHUD(null);
      }

      this.observeBoard();
    },

    observeBoard() {
      const board = document.querySelector('[x-data="ChallengeBoard"]');
      if (!board) return;
      const observer = new MutationObserver(() => {
        if (this.activeStone) {
          this.applyDOMFiltering();
        }
      });
      observer.observe(board, { childList: true, subtree: true });
    },

    activateDomain(stoneId) {
      const data = STONES_DATA.find(s => s.id === stoneId);
      if (!data) return;

      this.activeStone = stoneId;
      this.activeSubTrack = 'ALL';

      document.querySelectorAll('.xploitx-stone-item').forEach(btn => {
        btn.classList.remove('active');
      });
      const matchingBtn = document.querySelector(`.xploitx-stone-item[data-stone="${stoneId}"]`);
      if (matchingBtn) {
        matchingBtn.classList.add('active');
      }

      this.updateHoverHUD(null);
      this.renderControlsUI();
      this.filterChallenges();
    },

    selectStone(stoneId) {
      if (!stoneId || this.activeStone === stoneId) {
        window.location.href = '/challenges';
        return;
      }

      const target = STONES_DATA.find(s => s.id === stoneId);
      if (target && target.route) {
        window.location.href = target.route;
        return;
      }

      this.activateDomain(stoneId);
    },

    setHover(stoneId) {
      if (!stoneId) {
        this.updateHoverHUD(null);
        return;
      }
      const data = STONES_DATA.find(s => s.id === stoneId);
      if (data) {
        this.updateHoverHUD(data);
      }
    },

    updateHoverHUD(stoneData) {
      const hudEl = document.getElementById('xploitx-stones-hover-label');
      if (!hudEl) return;

      if (!stoneData) {
        if (this.activeStone) {
          const current = STONES_DATA.find(s => s.id === this.activeStone);
          if (current) {
            hudEl.innerHTML = `<span class="hud-tag" style="color: ${current.colorCss}; text-shadow: 0 0 10px ${current.glowCss};"><i class="fas fa-crosshairs me-1"></i> ACTIVE SECTOR: ${current.name}</span> <span class="text-muted ms-2 small">[ ${current.desc} ]</span>`;
            return;
          }
        }
        hudEl.innerHTML = `<span class="text-muted small"><i class="fas fa-crosshairs me-1 text-warning"></i> SELECT A COMBAT SECTOR TO DEPLOY &amp; ENGAGE TARGETS</span>`;
        return;
      }

      hudEl.innerHTML = `
        <span class="hud-tag fw-bold" style="color: ${stoneData.colorCss}; text-shadow: 0 0 12px ${stoneData.glowCss};">
          <i class="fas fa-fire me-1"></i> ${stoneData.name} SECTOR
        </span>
        <span class="text-light ms-2 small">• ${stoneData.fullName}</span>
        <span class="text-muted ms-2 small d-none d-md-inline">[ ${stoneData.desc} ]</span>
      `;
    },

    renderControlsUI() {
      const panel = document.getElementById('xploitx-stones-subtracks-bar');
      if (!panel) return;

      if (!this.activeStone) {
        panel.style.display = 'none';
        return;
      }

      const activeData = STONES_DATA.find(s => s.id === this.activeStone);
      if (!activeData) {
        panel.style.display = 'none';
        return;
      }

      panel.style.display = 'flex';
      panel.style.borderColor = activeData.colorCss;

      let html = `
        <div class="subtracks-header w-100 d-flex align-items-center flex-wrap gap-2">
          <span class="badge" style="background: ${activeData.glowCss}; border: 1px solid ${activeData.colorCss}; color: #ffffff;">
            <i class="fas fa-crosshairs me-1"></i> ${activeData.name}
          </span>
          <span class="text-muted small ms-2">${activeData.desc}</span>
        </div>
      `;

      panel.innerHTML = html;
      if (window.XploitxGSAP && typeof window.XploitxGSAP.animateSubtracks === 'function') {
        window.XploitxGSAP.animateSubtracks();
      }
    },

    selectSubTrack(stoneId, subTrack) {
      this.activeStone = stoneId;
      this.activeSubTrack = subTrack;
      this.renderControlsUI();
      this.filterChallenges();
    },

    filterChallenges() {
      window.dispatchEvent(new CustomEvent('xploitx-track-filtered', {
        detail: {
          stoneId: this.activeStone,
          subTrack: this.activeSubTrack,
          categories: this.getActiveCategories()
        }
      }));
      this.applyDOMFiltering();
      if (window.XploitxGSAP && typeof window.XploitxGSAP.animateChallenges === 'function') {
        window.XploitxGSAP.animateChallenges();
      }
    },

    getActiveCategories() {
      if (!this.activeStone) return null;
      const data = STONES_DATA.find(s => s.id === this.activeStone);
      return data ? data.categories : null;
    },

    applyDOMFiltering() {
      const activeData = this.activeStone ? STONES_DATA.find(s => s.id === this.activeStone) : null;
      document.querySelectorAll('.pt-5, .category-row').forEach(block => {
        const heading = block.querySelector('.category-header h3, h3');
        if (!heading) return;

        const catName = heading.innerText.trim().toLowerCase();

        if (!activeData) {
          block.style.display = '';
          return;
        }

        if (this.activeStone === 'pwn_misc') {
          if (this.activeSubTrack.includes('Pwn') || this.activeSubTrack.includes('Binary')) {
            block.style.display = (catName.includes('pwn') || catName.includes('bin') || catName.includes('exploit')) ? '' : 'none';
          } else if (this.activeSubTrack.includes('Misc')) {
            block.style.display = catName.includes('misc') ? '' : 'none';
          } else {
            const matches = activeData.categories.some(term => catName.includes(term));
            block.style.display = matches ? '' : 'none';
          }
          return;
        }

        const matches = activeData.categories.some(term => catName.includes(term));
        block.style.display = matches ? '' : 'none';
      });
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => window.XploitxStones.init());
  } else {
    window.XploitxStones.init();
  }
})();
