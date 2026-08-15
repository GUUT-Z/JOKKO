import {Bell, HelpCircle, Search} from "lucide-react";
function Navbar(){
    return(
        <header className="flex h-20 items-center justify-between border-b border-slate-200 bg-white px-6">

            {/* RECHERCHE */}
            <div className="flex w-96 items-center gap-3 rounded-xl bg-slate-50 px-4 py-2.5">
                <Search size={16} className="text-slate-400"/>
                <input type="text" placeholder="Rechercher..." className="w-full bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"/>
            </div>

            {/* ACTIONS*/}
            <div className="flex items-center gap-2">
                <button type="button" 
                className="rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700">
                    <Bell size={20} />
                </button>

                <button type="button"
                className="rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700">
                    <HelpCircle size={20} />
                </button>

                {/* PROFIL */}
                <div className="ml-2 flex items-center gap-3 border-l border-slate-200 pl-4">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-100 font-semibold text-teal-700">
                        A
                    </div>

                    <div>
                        <p className="text-sm font-semibold text-slate-800">
                            Administrateur
                        </p>
                        <p className="text-xs text-slate-400">
                            Admin
                        </p>
                    </div>
                </div>
            </div>
        </header>
    );
}
export default Navbar;