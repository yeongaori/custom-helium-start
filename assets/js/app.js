document.addEventListener('DOMContentLoaded', () => {
    const clockEl = document.getElementById('clock');
    const dateEl = document.getElementById('date');
    const searchForm = document.getElementById('search-form');
    const searchInput = document.getElementById('search-input');
    const searchIcon = document.querySelector('.search-icon');
    const searchCombobox = document.getElementById('search-combobox');
    const suggestionsList = document.getElementById('suggestions-list');

    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('preload')));

    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && searchInput.value) {
            searchInput.value = '';
            renderSuggestions([]);
        }
    });

    document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey && e.key === 'k') || (e.key === '/' && document.activeElement !== searchInput)) {
            e.preventDefault();
            searchInput.focus();
        }
    });

    let state = {
        selectedIndex: -1,
        currentSuggestions: [],
        suggestionElements: [],
        lastQuery: '',
        debounceTimer: null
    };

    function updateClock() {
        const now = new Date();
        const h = String(now.getHours()).padStart(2, '0');
        const m = String(now.getMinutes()).padStart(2, '0');

        if (clockEl) {
            clockEl.textContent = '';
            clockEl.appendChild(document.createTextNode(h));
            const colon = document.createElement('span');
            colon.className = 'colon';
            colon.textContent = ':';
            clockEl.appendChild(colon);
            clockEl.appendChild(document.createTextNode(m));
        }

        const options = { weekday: 'long', month: 'long', day: 'numeric' };
        const dateStr = now.toLocaleDateString('en-US', options);
        if (dateEl && dateEl.textContent !== dateStr) dateEl.textContent = dateStr;
    }

    const renderSuggestions = (suggestions) => {
        state.currentSuggestions = suggestions;
        state.selectedIndex = -1;

        while (suggestionsList.firstChild) suggestionsList.removeChild(suggestionsList.firstChild);

        if (suggestions.length === 0) {
            state.currentSuggestions = [];
            state.suggestionElements = [];
            suggestionsList.classList.remove('active');
            searchCombobox.setAttribute('aria-expanded', 'false');
            return;
        }

        const fragment = document.createDocumentFragment();
        suggestions.forEach((item, index) => {
            const li = document.createElement('li');
            li.className = 'suggestion-item';
            li.setAttribute('role', 'option');
            li.id = `suggestion-${index}`;

            li.insertAdjacentHTML('afterbegin', `
                <svg class="w-4 h-4 text-white/40 mr-2 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
            `);
            const textSpan = document.createElement('span');
            textSpan.className = 'text-white/90 truncate';
            textSpan.textContent = item;
            li.appendChild(textSpan);
            li.dataset.value = item;

            li.addEventListener('mousedown', (e) => {
                e.preventDefault();
                searchInput.value = li.dataset.value;
                searchForm.dispatchEvent(new Event('submit'));
            });

            li.addEventListener('mouseenter', () => updateSelection(index));
            fragment.appendChild(li);
        });

        suggestionsList.appendChild(fragment);
        state.suggestionElements = Array.from(suggestionsList.querySelectorAll('.suggestion-item'));
        suggestionsList.classList.add('active');
        searchCombobox.setAttribute('aria-expanded', 'true');
    };

    const updateSelection = (index) => {
        state.suggestionElements.forEach(i => i.classList.remove('selected'));
        state.selectedIndex = index;
        if (index >= 0 && index < state.suggestionElements.length) {
            const el = state.suggestionElements[index];
            el.classList.add('selected');
            searchInput.setAttribute('aria-activedescendant', el.id);
        } else {
            searchInput.setAttribute('aria-activedescendant', '');
        }
    };

    window.handleGoogleSuggestions = (data) => {
        searchIcon.classList.remove('loading');
        const script = document.getElementById('google-suggest-script');
        if (script) script.remove();
        if (data && data[0] === state.lastQuery && data[1]) renderSuggestions(data[1].slice(0, 6));
    };

    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim();

        clearTimeout(state.debounceTimer);
        state.lastQuery = query;

        if (!query) {
            renderSuggestions([]);
            return;
        }

        searchIcon.classList.add('loading');
        state.debounceTimer = setTimeout(() => {
            const oldScript = document.getElementById('google-suggest-script');
            if (oldScript) oldScript.remove();
            const script = document.createElement('script');
            script.id = 'google-suggest-script';
            script.src = `https://suggestqueries.google.com/complete/search?client=chrome&q=${encodeURIComponent(query)}&callback=handleGoogleSuggestions`;
            script.onerror = () => {
                searchIcon.classList.remove('loading');
                script.remove();
            };
            document.body.appendChild(script);
        }, 150);
    });

    searchInput.addEventListener('keydown', (e) => {
        if (!suggestionsList.classList.contains('active')) return;
        const items = suggestionsList.querySelectorAll('.suggestion-item');
        if (items.length === 0) return;

        if (e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey)) {
            e.preventDefault();
            const nextIdx = state.selectedIndex < items.length - 1 ? state.selectedIndex + 1 : 0;
            updateSelection(nextIdx);
            searchInput.value = items[nextIdx].dataset.value;
        } else if (e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey)) {
            e.preventDefault();
            const prevIdx = state.selectedIndex > 0 ? state.selectedIndex - 1 : items.length - 1;
            updateSelection(prevIdx);
            searchInput.value = items[prevIdx].dataset.value;
        } else if (e.key === 'Escape') {
            renderSuggestions([]);
        }
    });

    document.addEventListener('click', (e) => {
        if (!searchForm.contains(e.target)) suggestionsList.classList.remove('active');
    });

    searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const inputVal = searchInput.value.trim();
        if (!inputVal) return;

        const urlPattern = /^(https?:\/\/)?((localhost|[\w\-]+(\.[\w\-]+)+)|(\d{1,3}\.){3}\d{1,3})(:\d+)?(\/[\w\-\.\/?%&@=#+~]*)?$/i;
        if (urlPattern.test(inputVal)) {
            window.location.href = /^https?:\/\//i.test(inputVal) ? inputVal : `https://${inputVal}`;
        } else {
            window.location.href = `${CONFIG.search.url}${encodeURIComponent(inputVal)}`;
        }
    });

    updateClock();
    setInterval(updateClock, 1000);
});
