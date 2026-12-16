(() => {
    const names = new Map(Object.entries({
        js:'JavaScript', javascript:'JavaScript', ts:'TypeScript', typescript:'TypeScript',
        jsx:'JSX', tsx:'TSX', java:'Java', go:'Go', golang:'Go', asm:'Assembly', nasm:'NASM',
        assembly:'Assembly', cpp:'C++', 'c++':'C++', c:'C', cs:'C#', csharp:'C#', 'c#':'C#',
        py:'Python', python:'Python', rs:'Rust', rust:'Rust', sh:'Shell', shell:'Shell',
        bash:'Bash', powershell:'PowerShell', html:'HTML', css:'CSS', sql:'SQL', json:'JSON',
        xml:'XML', yaml:'YAML', yml:'YAML', md:'Markdown', markdown:'Markdown', mermaid:'Mermaid',
        php:'PHP', kotlin:'Kotlin', swift:'Swift', lua:'Lua', text:'纯文本', plaintext:'纯文本'
    }));

    async function copy(code) {
        const text = code.textContent;
        try {
            await navigator.clipboard.writeText(text);
        } catch {
            // Local files and non-secure origins may lack the Clipboard API.
            const selection = window.getSelection();
            const range = document.createRange();
            range.selectNodeContents(code);
            selection.removeAllRanges();
            selection.addRange(range);
            if (!document.execCommand('copy')) throw Error('Clipboard unavailable');
            selection.removeAllRanges();
        }
    }

    document.querySelectorAll('.blog-article pre > code').forEach(code => {
        const pre = code.parentElement;
        const lang = [...code.classList].find(c => c.startsWith('language-'))?.slice(9) || '';
        const block = document.createElement('div');
        block.className = 'code-block';
        const header = document.createElement('div');
        header.className = 'code-tools';
        const label = document.createElement('span');
        label.textContent = names.get(lang.toLowerCase()) || lang || '未标注语言';
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-live', 'polite');
        button.textContent = '复制';
        let timer;
        button.addEventListener('click', async () => {
            clearTimeout(timer);
            try {
                await copy(code);
                button.textContent = '已复制';
            } catch {
                button.textContent = '请手动复制';
            }
            timer = setTimeout(() => { button.textContent = '复制'; }, 2000);
        });
        pre.before(block);
        header.append(label, button);
        block.append(header, pre);
    });
})();
