#ifdef _WIN32
#include <windows.h>
#include <delayimp.h>
#include <cstring>
static FARPROC WINAPI flamingo_delay_hook(unsigned notification, PDelayLoadInfo info) {
    if (notification != dliNotePreLoadLibrary) return nullptr;
    if (_stricmp(info->szDll, "node.exe") == 0 || _stricmp(info->szDll, "node.dll") == 0)
        return reinterpret_cast<FARPROC>(GetModuleHandleW(nullptr));
    return nullptr;
}
extern "C" const PfnDliHook __pfnDliNotifyHook2 = flamingo_delay_hook;
#endif
