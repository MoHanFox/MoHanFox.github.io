(() => {
    const shell = document.querySelector('.shell');
    const config = window.terminalConfig;
    if (!shell || !config) return;
    const home = '/home/mohan';
    const log = shell.querySelector('.shell-log');
    const input = shell.querySelector('input');
    const prompt = shell.querySelector('label');
    const history = [];
    let cwd = home, old = home, cursor = 0, draft = '';
    const fs = new Map([['/', null], ['/tmp', null], ['/etc', null], ['/home', null], [home, null],
        ['/etc/hostname', 'halo'], ['/etc/os-release', 'NAME="MOHAN Linux"']]);
    const fail = msg => { throw Error(msg); };
    const parent = p => p.slice(0, p.lastIndexOf('/')) || '/';
    const base = p => p.split('/').pop() || '/';
    const path = (p = '.') => {
        p = p.replace(/^~(?=\/|$)/, home);
        const parts = [];
        for (const s of (p.startsWith('/') ? p : cwd + '/' + p).split('/')) {
            if (s === '..') parts.pop();
            else if (s && s !== '.') parts.push(s);
        }
        return '/' + parts.join('/');
    };
    const dir = p => fs.get(p) === null;
    const check = p => fs.has(p) ? p : fail(p + ': No such file or directory');
    function write(p, value, recursive = false) {
        if (p.length > 512 || fs.size > 500 || value?.length > 32000) fail('Virtual filesystem limit');
        if (recursive && !fs.has(parent(p))) write(parent(p), null, true);
        if (!dir(parent(p))) fail('Missing directory: ' + parent(p));
        if (fs.has(p) && dir(p) !== (value === null)) fail('Incompatible file type: ' + p);
        fs.set(p, value);
    }
    for (const [file, text] of Object.entries(config.files)) write(path(file), text, true);
    const children = p => [...fs.keys()].filter(k => k !== '/' && parent(k) === p).sort();
    const read = p => dir(check(p)) ? fail(p + ': Is a directory') : fs.get(p);
    const env = () => ({ USER:'mohan', HOME:home, SHELL:'/bin/bash', HOSTNAME:'halo', PWD:cwd, PATH:'/usr/bin:/bin' });
    const groups = [
        'ls ll dir tree find pwd cd basename dirname realpath stat file du df',
        'cat tac head tail less more grep sort uniq wc cut tr rev nl tee',
        'touch mkdir rmdir cp mv rm echo printf seq',
        'whoami id hostname uname neofetch fastfetch date cal uptime env printenv ps top free',
        'history clear reset exit help man which type true false'
    ];
    const commands = groups.join(' ').split(' ');
    function run(tokens, stdin) {
        let [cmd, ...args] = tokens;
        if (!cmd) return '';
        if (cmd === 'll') args.unshift('-la');
        const flags = args.filter(x => /^-[a-zA-Z]/.test(x)).join('');
        const a = args.filter(x => !/^-[a-zA-Z]/.test(x));
        const target = path(a[0]);
        const files = paths => paths.length ? paths.map(f => read(path(f))).join('\n') : stdin;
        const rows = paths => files(paths).split('\n');
        const lines = arr => arr.join('\n');
        const need = n => { if (a.length < n) fail(cmd + ': missing operand'); };
        switch (cmd) {
        case 'help': case 'man': return 'MOHAN shell · 浏览器模拟，刷新后重置\n' + lines(groups) +
            '\n支持 |  >  >>  <  ;  &&  *  ?  $HOME\n例：ls -la | grep flag   ·   echo hello > note.txt';
        case 'type': case 'which': return commands.includes(a[0]) ? '/usr/bin/' + a[0] : fail('Not found');
        case 'true': return '';
        case 'false': fail('exit 1'); break;
        case 'history': return lines(history.map((s,i) => (i+1) + '  ' + s));
        case 'clear': case 'reset': case 'exit':
            log.replaceChildren();
            if (cmd !== 'clear') { cwd = home; old = home; return config.welcome; }
            return '';
        case 'pwd': return cwd;
        case 'cd': {
            const next = a[0] === '-' ? old : path(a[0] || '~');
            if (!dir(check(next))) fail('Not a directory');
            old = cwd; cwd = next; return '';
        }
        case 'basename': return base(target);
        case 'dirname': return parent(target);
        case 'realpath': return target;
        case 'ls': case 'll': case 'dir':
            return lines((a.length ? a : ['.']).flatMap(f => {
                const p = check(path(f));
                return (dir(p) ? children(p) : [p]).filter(k => flags.includes('a') || !base(k).startsWith('.')).map(k =>
                    (flags.includes('l') ? (dir(k) ? 'drwxr-xr-x' : '-rw-r--r--') + '  mohan  ' : '') +
                    base(k) + (dir(k) ? '/' : ''));
            }));
        case 'tree': case 'find': {
            const root = check(path(args[0]?.startsWith('-') ? '.' : args[0]));
            const result = [];
            const pattern = args.includes('-name') ? args[args.indexOf('-name')+1] : '*';
            const visit = (p, prefix, marker) => {
                if (cmd === 'tree') result.push(prefix + marker + base(p));
                else if (glob(pattern,base(p))) result.push(p);
                const kids = children(p);
                kids.forEach((k,i) => visit(k,prefix + (marker ? '   ' : ''),i === kids.length-1 ? '└─ ' : '├─ '));
            };
            visit(root,'',''); return lines(result);
        }
        case 'du': case 'stat': case 'file': return check(target) + ': ' + (dir(target) ? 'directory' : 'text, ' + new TextEncoder().encode(read(target)).length + ' bytes');
        case 'mkdir': case 'touch':
            need(1);
            for (const f of a) {
                const p = path(f);
                if (cmd === 'touch' && fs.has(p)) continue;
                write(p, cmd === 'touch' ? '' : null, flags.includes('p'));
            }
            return '';
        case 'cp': case 'mv': {
            need(2);
            const dest = path(a[1]);
            const to = dir(dest) ? path(dest + '/' + base(target)) : dest;
            if (to !== target) {
                write(to,read(target));
                if (cmd === 'mv') fs.delete(target);
            }
            return '';
        }
        case 'rm': case 'rmdir':
            need(1);
            for (const f of a) {
                const p = check(path(f));
                if (['/', home, '/home', '/etc'].includes(p) || cwd === p || cwd.startsWith(p+'/')) fail('Protected directory');
                if (cmd === 'rmdir' && !dir(p)) fail('Not a directory');
                if (dir(p) && (cmd === 'rm' ? !flags.includes('r') : children(p).length)) fail('Directory not empty or missing -r');
                for (const key of fs.keys()) if (key === p || key.startsWith(p+'/')) fs.delete(key);
            }
            return '';
        case 'echo': return args.slice(args[0] === '-n' ? 1 : 0).join(' ');
        case 'printf': {
            let i = 1;
            return (args[0] || '').replace(/%[sd]/g, () => args[i++] || '').replace(/\\n/g,'\n');
        }
        case 'seq': {
            const start = a.length > 1 ? +a[0] : 1;
            return lines(Array.from({length: Math.min(500,+a.at(-1)-start+1)},(_,i) => start+i));
        }
        case 'cat': case 'more': case 'less': return files(a);
        case 'tac': return lines(rows(a).reverse());
        case 'tee': for (const f of a) write(path(f),stdin); return stdin;
        case 'head': case 'tail': {
            const opts = [...args];
            const n = opts[0] === '-n' ? Number(opts.splice(0,2)[1]) : /^-\d+$/.test(opts[0]) ? -Number(opts.shift()) : 10;
            return n ? lines(cmd === 'head' ? rows(opts).slice(0,n) : rows(opts).slice(-n)) : '';
        }
        case 'grep': {
            need(1);
            const norm = s => flags.includes('i') ? s.toLowerCase() : s;
            const hits = rows(a.slice(1)).flatMap((s,i) => norm(s).includes(norm(a[0])) !== flags.includes('v') ?
                [(flags.includes('n') ? (i+1)+':' : '') + s] : []);
            return flags.includes('c') ? String(hits.length) : lines(hits);
        }
        case 'sort': {
            const sorted = rows(a).sort(flags.includes('n') ? (x,y)=>x-y : undefined);
            return lines(flags.includes('r') ? sorted.reverse() : sorted);
        }
        case 'uniq': return lines(rows(a).filter((s,i,r)=>s!==r[i-1]));
        case 'nl': return lines(rows(a).map((s,i)=>(i+1)+'  '+s));
        case 'rev': return lines(rows(a).map(s=>[...s].reverse().join('')));
        case 'cut': {
            const opts = [...args]; let sep = '\t', field = 1;
            while (opts[0]?.startsWith('-')) {
                const opt = opts.shift(), value = opt.slice(2) || opts.shift();
                if (opt[1] === 'd') sep = value; else field = Number(value);
            }
            return lines(rows(opts).map(s=>s.split(sep)[field-1] || ''));
        }
        case 'tr': need(2); return [...stdin].map(c=>a[0].includes(c) ? a[1][a[0].indexOf(c)] || '' : c).join('');
        case 'wc': {
            const text = files(a);
            const sizes = {l:text ? text.split('\n').length : 0,w:text.match(/\S+/g)?.length || 0,c:new TextEncoder().encode(text).length};
            return Object.keys(sizes).filter(k=>!flags || flags.includes(k)).map(k=>sizes[k]).join(' ');
        }
        case 'whoami': return 'mohan';
        case 'hostname': return 'halo';
        case 'id': return 'uid=1000(mohan) gid=1000(mohan)';
        case 'uname': return flags ? 'Linux halo 6.12.0-mohan x86_64 GNU/Linux (simulated)' : 'Linux';
        case 'date': return new Date().toString();
        case 'cal': {
            const now = new Date(), y = now.getFullYear(), m = now.getMonth();
            let out = y+' / '+(m+1)+'\nSu Mo Tu We Th Fr Sa\n'+'   '.repeat(new Date(y,m,1).getDay());
            for (let d=1;d<=new Date(y,m+1,0).getDate();d++) out+=String(d).padStart(2)+(new Date(y,m,d).getDay()===6?'\n':' ');
            return out;
        }
        case 'uptime': return 'up ' + Math.floor(performance.now()/1000) + ' seconds';
        case 'env': case 'printenv': return a.length ? env()[a[0]] || '' : lines(Object.entries(env()).map(pair=>pair.join('=')));
        case 'neofetch': case 'fastfetch': return ' /\\_/\\    mohan@halo\n( o.o )   OS: MOHAN Linux (web)\n > ^ <    Shell: simulated bash\n          Files: ' + fs.size;
        case 'ps': case 'top': return 'PID  COMMAND\n  1  init\n  2  bash';
        case 'df': return 'virtualfs  /  '+fs.size+' entries';
        case 'free': return 'Virtual files: '+(500-fs.size)+' slots free';
        default: fail(cmd + ': command not found · help');
        }
    }
    // Wildcard matching without compiling visitor input as regular expressions.
    function glob(pattern, name) {
        let i=0, j=0, star=-1, mark=0;
        while (j < name.length) {
            if (pattern[i] === '*') { star=i++; mark=j; }
            else if (pattern[i] === '?' || pattern[i] === name[j]) { i++; j++; }
            else if (star >= 0) { i=star+1; j=++mark; }
            else return false;
        }
        return !pattern.slice(i).replaceAll('*','');
    }

    function execute(line) {
        const tokens = line.match(/"[^"]*"|'[^']*'|&&|>>|[|;<>]|[^\s|;<>&"']+|./gu) || [];
        let args=[], redirect='', dest='', append=false, stdin='', output=[];
        for (const token of [...tokens,';']) {
            if (!token.trim()) continue;
            if (['|',';','&&'].includes(token)) {
                if (redirect) fail('Missing filename');
                const result = String(run(args,stdin)).slice(0,32000);
                args=[]; stdin='';
                if (dest) {
                    write(dest, append && fs.has(dest) ? read(dest)+'\n'+result : result);
                    dest=''; append=false;
                } else if (token === '|') stdin=result;
                else if (result) output.push(result);
                continue;
            }
            if (['>','>>','<'].includes(token)) { redirect=token; continue; }
            const quoted = /^["']/.test(token);
            if (quoted && token.length === 1) fail('Unclosed quote');
            let word = quoted ? token.slice(1,-1) : token;
            if (!token.startsWith("'")) word=word.replace(/\$(\w+)/g,(_,k)=>Object.hasOwn(env(),k)?env()[k]:'');
            if (redirect) {
                if (redirect === '<') stdin=read(path(word));
                else { dest=path(word); append=redirect==='>>'; }
                redirect='';
            } else if (!quoted && /[*?]/.test(word) && args[0] !== 'find') {
                const matches=children(parent(path(word))).filter(p=>glob(base(word),base(p)) && !base(p).startsWith('.'));
                args.push(...(matches.length ? matches : [word]));
            } else args.push(word);
        }
        return output.join('\n');
    }

    function print(text, cls='') {
        const row=document.createElement('div');
        row.className=cls;
        row.textContent=text;
        log.append(row);
        while (log.childElementCount>120) log.firstChild.remove();
    }
    function refresh() {
        prompt.textContent='mohan@halo:' + (cwd === home || cwd.startsWith(home+'/') ? '~'+cwd.slice(home.length) : cwd) + '$';
        log.parentElement.scrollTop=log.parentElement.scrollHeight;
    }
    function submit(line) {
        line=line.trim();
        if (!line) return;
        print(prompt.textContent+' '+line,'cmd');
        history.push(line);
        if (history.length>100) history.shift();
        cursor=history.length; draft=''; input.value='';
        try {
            const result=execute(line);
            if (result) print(result);
        } catch (error) { print('bash: '+error.message,'err'); }
        refresh();
    }
    input.maxLength=512;
    input.form.onsubmit=e=>{ e.preventDefault(); submit(input.value); };
    input.addEventListener('keydown',e=>{
        if (e.isComposing) return;
        if (e.key==='ArrowUp'||e.key==='ArrowDown') {
            if (cursor===history.length) draft=input.value;
            cursor=Math.max(0,Math.min(history.length,cursor+(e.key==='ArrowUp'?-1:1)));
            input.value=history[cursor]??draft;
        } else if (e.key==='Tab'&&!e.shiftKey && input.value) {
            const word=input.value.split(/\s+/).pop();
            const prefix=word.slice(0,word.lastIndexOf('/')+1);
            const options=word===input.value ? commands : children(path(prefix||'.')).map(p=>prefix+base(p)+(dir(p)?'/':''));
            const matches=options.filter(x=>x.startsWith(word));
            if (matches.length===1) input.value=input.value.slice(0,input.value.length-word.length)+matches[0]+(matches[0].endsWith('/')?'':' ');
            else if (matches.length) print(matches.join('  '));
        } else if (e.ctrlKey&&e.key==='l') log.replaceChildren();
        else if (e.ctrlKey&&e.key==='c'&&!window.getSelection().toString()&&input.selectionStart===input.selectionEnd) {
            print(prompt.textContent+' '+input.value+' ^C'); input.value='';
        } else return;
        e.preventDefault(); refresh();
    });
    print(config.welcome); refresh();
})();
