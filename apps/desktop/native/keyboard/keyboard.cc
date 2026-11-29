// HypeMyStream keyboard addon — thin N-API wrapper around Windows SendInput.
//
// Exposes:
//   keyDown(keys: string[]) => number   presses all keys, returns events Windows accepted
//   keyUp(keys: string[])   => number   releases all keys in reverse order
// Events use KEYEVENTF_SCANCODE (+ KEYEVENTF_EXTENDEDKEY for E0-prefixed scan codes).
// Non-Windows builds compile to a no-op that reports zero events.

#include <napi.h>

#include <cctype>
#include <cstdint>
#include <string>
#include <unordered_map>
#include <vector>

#ifdef _WIN32
#include <windows.h>
#endif

namespace {

struct ScanKey {
  uint16_t scan;
  bool extended;
};

#ifdef _WIN32

// Named keys -> virtual-key codes. Single letters and digits are handled below.
WORD VirtualKeyFor(const std::string& name) {
  std::string key;
  key.reserve(name.size());
  for (unsigned char c : name) key.push_back(static_cast<char>(std::tolower(c)));

  static const std::unordered_map<std::string, WORD> kNamedKeys = {
      {"backspace", VK_BACK}, {"tab", VK_TAB},          {"enter", VK_RETURN},     {"return", VK_RETURN},
      {"shift", VK_SHIFT},    {"ctrl", VK_CONTROL},     {"control", VK_CONTROL},  {"alt", VK_MENU},
      {"menu", VK_MENU},      {"pause", VK_PAUSE},      {"capslock", VK_CAPITAL}, {"escape", VK_ESCAPE},
      {"esc", VK_ESCAPE},     {"space", VK_SPACE},      {" ", VK_SPACE},          {"pageup", VK_PRIOR},
      {"pagedown", VK_NEXT},  {"end", VK_END},          {"home", VK_HOME},        {"left", VK_LEFT},
      {"up", VK_UP},          {"right", VK_RIGHT},      {"down", VK_DOWN},        {"insert", VK_INSERT},
      {"delete", VK_DELETE},  {"win", VK_LWIN},         {"lwin", VK_LWIN},        {"rwin", VK_RWIN},
      {"numlock", VK_NUMLOCK}, {"scrolllock", VK_SCROLL}, {"f1", VK_F1},          {"f2", VK_F2},
      {"f3", VK_F3},          {"f4", VK_F4},            {"f5", VK_F5},            {"f6", VK_F6},
      {"f7", VK_F7},          {"f8", VK_F8},            {"f9", VK_F9},            {"f10", VK_F10},
      {"f11", VK_F11},        {"f12", VK_F12},          {"lshift", VK_LSHIFT},    {"rshift", VK_RSHIFT},
      {"lctrl", VK_LCONTROL}, {"rctrl", VK_RCONTROL},   {"lalt", VK_LMENU},       {"ralt", VK_RMENU},
  };

  auto it = kNamedKeys.find(key);
  if (it != kNamedKeys.end()) return it->second;

  if (key.size() == 1) {
    const char c = key[0];
    if (c >= 'a' && c <= 'z') return static_cast<WORD>(c - 'a' + 'A');
    if (c >= '0' && c <= '9') return static_cast<WORD>(c);
  }
  return 0;
}

// Resolve a JS string[] into scan codes. Unknown names and non-strings are skipped.
std::vector<ScanKey> ResolveKeys(const Napi::Array& keys) {
  std::vector<ScanKey> out;
  out.reserve(keys.Length());
  for (uint32_t i = 0; i < keys.Length(); i++) {
    Napi::Value value = keys.Get(i);
    if (!value.IsString()) continue;
    const WORD vk = VirtualKeyFor(value.As<Napi::String>().Utf8Value());
    if (vk == 0) continue;
    const UINT sc = MapVirtualKeyW(vk, MAPVK_VK_TO_VSC_EX);
    if ((sc & 0xFF) == 0) continue;
    out.push_back({static_cast<WORD>(sc & 0xFF), (sc >> 8) == 0xE0});
  }
  return out;
}

INPUT MakeInput(const ScanKey& key, bool up) {
  INPUT input{};
  input.type = INPUT_KEYBOARD;
  input.ki.wVk = 0;
  input.ki.wScan = key.scan;
  input.ki.dwFlags = KEYEVENTF_SCANCODE | (key.extended ? KEYEVENTF_EXTENDEDKEY : 0) | (up ? KEYEVENTF_KEYUP : 0);
  input.ki.time = 0;
  input.ki.dwExtraInfo = 0;
  return input;
}

UINT Send(const std::vector<INPUT>& inputs) {
  if (inputs.empty()) return 0;
  return SendInput(static_cast<UINT>(inputs.size()), const_cast<INPUT*>(inputs.data()), sizeof(INPUT));
}

#endif  // _WIN32

Napi::Value KeyDown(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();
  if (info.Length() < 1 || !info[0].IsArray()) {
    Napi::TypeError::New(env, "keyDown(keys: string[]) expected").ThrowAsJavaScriptException();
    return env.Undefined();
  }
#ifdef _WIN32
  const std::vector<ScanKey> keys = ResolveKeys(info[0].As<Napi::Array>());
  std::vector<INPUT> inputs;
  inputs.reserve(keys.size());
  for (const ScanKey& key : keys) inputs.push_back(MakeInput(key, false));
  return Napi::Number::New(env, Send(inputs));
#else
  return Napi::Number::New(env, 0);
#endif
}

Napi::Value KeyUp(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();
  if (info.Length() < 1 || !info[0].IsArray()) {
    Napi::TypeError::New(env, "keyUp(keys: string[]) expected").ThrowAsJavaScriptException();
    return env.Undefined();
  }
#ifdef _WIN32
  const std::vector<ScanKey> keys = ResolveKeys(info[0].As<Napi::Array>());
  std::vector<INPUT> inputs;
  inputs.reserve(keys.size());
  for (auto it = keys.rbegin(); it != keys.rend(); ++it) inputs.push_back(MakeInput(*it, true));
  return Napi::Number::New(env, Send(inputs));
#else
  return Napi::Number::New(env, 0);
#endif
}

Napi::Object Init(Napi::Env env, Napi::Object exports) {
  exports.Set("keyDown", Napi::Function::New(env, KeyDown));
  exports.Set("keyUp", Napi::Function::New(env, KeyUp));
  return exports;
}

}  // namespace

NODE_API_MODULE(keyboard, Init)
