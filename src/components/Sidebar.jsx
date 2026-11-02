import { useState, useEffect } from 'react';
import { LayoutDashboard, ArrowLeftRight, PlusCircle, LogOut, Wallet, PiggyBank, BarChart3, Settings as SettingsIcon, CircleHelp, Menu, X, Banknote, Landmark } from 'lucide-react';
import ProfileCard from './ProfileCard';

// javaScript array of objects
// key - a value that gets compared against activeTab to know which Nav item is currently selected and 
// get passed to onTabChange when clicked

// label - human readable text shown on the button
const NAV_ITEMS = [
    {key:'overview', label: 'Overview',icon: LayoutDashboard},
    {key:'transactions', label: 'Transactions',icon: ArrowLeftRight},
    {key:'income', label: 'Income', icon: Banknote},
    {key:'accounts', label: 'Accounts', icon: Landmark},
    {key:'add-expense',label: 'Add Expense', icon: PlusCircle},
    {key:'budgets', label: 'Budgets', icon: PiggyBank},
    {key: 'analytics', label:'Analytics', icon: BarChart3},
    {key: 'settings', label: 'Settings', icon: SettingsIcon},
    {key: 'help', label: 'Help', icon: CircleHelp},
];


//Sidebar is fully controlled by the parent Dashboard: it receives the
//current activeTab plus a setter, and simply reports user clicks upward


// declares component as a function {activeTab, onTabChange,onLogout} - it is destructing the props object right in the function signature
//
function Sidebar({ activeTab, onTabChange, onLogout, onProfileSaved }) {
    const [mobileOpen, setMobileOpen] = useState(false);

    useEffect(() => {
        if (!mobileOpen) return;

        const onKeyDown = (event) => {
            if (event.key === 'Escape') setMobileOpen(false);
        };

        document.addEventListener('keydown', onKeyDown);
        document.body.style.overflow = 'hidden';

        return () => {
            document.removeEventListener('keydown', onKeyDown);
            document.body.style.overflow = '';
        };
    }, [mobileOpen]);

    const handleTabChange = (key) => {
        onTabChange(key);
        setMobileOpen(false);
    };

    return (
        <>
            {/* Mobile top bar */}
            <div className="sticky top-0 z-40 flex items-center justify-between bg-slate-950 px-4 py-3 text-white shadow-lg lg:hidden">
                <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
                        <Wallet className="h-4 w-4" />
                    </div>
                    <span className="text-base font-semibold tracking-tight">Expense Tracker</span>
                </div>
                <button
                    type="button"
                    onClick={() => setMobileOpen(true)}
                    className="rounded-lg p-2 text-indigo-100 transition-colors hover:bg-white/10 hover:text-white"
                    aria-label="Open menu"
                    aria-expanded={mobileOpen}
                >
                    <Menu className="h-5 w-5" />
                </button>
            </div>

            {/* Mobile overlay */}
            <button
                type="button"
                aria-label="Close menu overlay"
                className={`fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm transition-opacity lg:hidden ${
                    mobileOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
                }`}
                onClick={() => setMobileOpen(false)}
                tabIndex={mobileOpen ? 0 : -1}
            />

            {/* Sidebar — full viewport height on desktop; drawer on mobile */}
            <aside
                className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-[min(100%,18rem)] flex-col justify-between overflow-y-auto bg-slate-950 px-4 py-6 text-white shadow-2xl transition-transform duration-300 ease-out lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-72 lg:shrink-0 lg:translate-x-0 lg:shadow-none ${
                    mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
                }`}
            >
                <div>
                    <div className='mb-8 flex items-center justify-between gap-3 px-2 lg:mb-10'>
                        <div className='flex items-center gap-3'>
                            <div className='flex h-10 w-10 items-center justify-center rounded-xl bg-white/15'>
                                <Wallet className="h-5 w-5"/>
                            </div>
                            <span className='text-lg font-semibold tracking-tight'>Expense Tracker</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setMobileOpen(false)}
                            className="rounded-lg p-2 text-indigo-100 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
                            aria-label="Close menu"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    { /*marks this block as navigation region*/}
                    <nav className="space-y-1">
                   { /*starts a list since buttons are naturally a list */}
                    <ul className='space-y-1'>
                        {NAV_ITEMS.map((item) => {
                            const Icon = item.icon;
                            const isActive = activeTab === item.key;
                            return(
                            //react uses key to track which item is which across re-renders
                            <li key={item.key}>
                                <button type="button" 
                                onClick={() => handleTabChange(item.key)}
                                aria-current={activeTab === item.key ? 'page' : 'false'}
                                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                                    isActive 
                                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20 ring-1 ring-indigo-300 border-l-4 border-indigo-400'
                                    : 'text-indigo-100 hover:bg-white/10 hover:text-white'
                                }`}
                            >
                                <Icon className="h-4 w-4" />
                                {item.label}
                            </button>
                            </li>
                        );
                        })}
                    </ul>

                    <div className="mt-6 flex flex-col gap-3 border-t border-white/10 pt-5">
                        <ProfileCard variant="sidebar" onProfileSaved={onProfileSaved} />
                        <button
                            type="button"
                            onClick={onLogout}
                            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-indigo-100 transition-colors hover:bg-white/10 hover:text-white"
                        >
                            <LogOut className="h-4 w-4" />
                            Logout
                        </button>
                    </div>
                </nav>
                </div>

                <div className="mt-auto px-3 pt-6 text-center">
                    <p className="text-xs text-indigo-100/80">
                        <a
                            href="/privacy"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline underline-offset-4 transition-colors hover:text-white"
                        >
                            Privacy
                        </a>
                        <span className="mx-2">·</span>
                        <a
                            href="/terms"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline underline-offset-4 transition-colors hover:text-white"
                        >
                            Terms
                        </a>
                    </p>
                    <p className="mt-3 text-[10px] font-medium uppercase tracking-[0.2em] text-white">
                        Proudly created by
                        <span className="mt-1.5 block text-xs font-semibold normal-case tracking-wide text-white">
                            Sibonakaliso
                        </span>
                    </p>
                </div>
            </aside>
        </>
    );
}
// makes this component to be imported elsewhere
export default Sidebar;
