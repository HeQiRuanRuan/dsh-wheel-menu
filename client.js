window.__ModuleLoader__.load({
  id: 'dsh-wheel-menu',
  factory(require) {
    'use strict'

    const React = require('react')
    const h = React.createElement
    const { useEffect, useRef, useState, useSyncExternalStore } = React
    let createPortal = null
    try {
      const reactDom = require('react-dom')
      if (reactDom && typeof reactDom.createPortal === 'function') createPortal = reactDom.createPortal
    } catch {
      createPortal = null
    }

    const NS = 'wheelMenu'
    const API = '/dsh-wheel-menu/state'
    const WINDOW_API = '/dsh-wheel-menu/window'
    const STORAGE_KEY = 'dsh.wheel-menu.config.v1'
    const LEGACY_HISTORY_KEY = 'dsh.wheel-menu.conversation-history.v1'
    const OPEN_CLASS = 'dsh-wheel-menu-open'
    // Keep this in sync with DSH's modalSelector. The wheel must not open over
    // a modal layer, and a DSH shortcut invoked from the wheel must carry the
    // same modal identity its own keyboard router would see.
    const MODAL_SELECTOR = '[role="dialog"][aria-modal="true"], [data-menu-popup], [role="menu"]'
    const VERSION = '1.6.0'
    const CELL_COUNT = 24
    const INNER_COUNT = 8
    const OUTER_COUNT = 16
    const CELL_TYPES = [
      'empty',
      'command',
      'panel',
      'pluginRef',
      'shortcut',
      'dshShortcut',
      'custom',
      'permission',
      'mode',
      'windowMinimize',
      'windowMaximize',
    ]
    const BUILTIN_COMMANDS = {
      goal: { definitionId: '@deepseek-ai/dsh-command-goal', en: 'goal', zh: '目标' },
      plan: { definitionId: '@deepseek-ai/dsh-plan-mode', en: 'plan', zh: '计划' },
      feedback: { definitionId: '@deepseek-ai/dsh-command-feedback', en: 'feedback', zh: '反馈' },
      compact: { definitionId: '@deepseek-ai/dsh-command-compact', en: 'compact', zh: '压缩' },
      permission: { definitionId: '@deepseek-ai/dsh-permission-presets', en: 'permission', zh: '权限' },
      export: { definitionId: '@deepseek-ai/dsh-session-log-export', en: 'export', zh: '导出' },
    }
    const BUILTIN_BY_DEFINITION = new Map(
      Object.entries(BUILTIN_COMMANDS).map(([key, command]) => [command.definitionId, key]),
    )
    const BUILTIN_BY_NAME = new Map(
      Object.entries(BUILTIN_COMMANDS).map(([key, command]) => [command.en, key]),
    )
    const BUILTIN_PRESETS = {
      'read-only': { key: 'preset.readOnly', name: 'Read Only' },
      'workspace-write': { key: 'preset.workspaceWrite', name: 'Workspace Write' },
      'danger-full-access': { key: 'preset.fullAccess', name: 'Full access' },
      auto: { key: 'preset.auto', name: 'Auto review' },
    }
    const BUILTIN_MODES = {
      standard: { nameKey: 'mode.standard', descriptionKey: 'mode.desc.standard' },
      chat: { nameKey: 'mode.chat', descriptionKey: 'mode.desc.chat' },
      ptc: { nameKey: 'mode.ptc', descriptionKey: 'mode.desc.ptc' },
      minimal: { nameKey: 'mode.minimal', descriptionKey: 'mode.desc.minimal' },
      cordis: { nameKey: 'mode.cordis', descriptionKey: 'mode.desc.cordis' },
    }
    const PLUGIN_PACKAGE = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/u
    const WINDOW_TYPES = new Set(['windowMinimize', 'windowMaximize'])
    const DEFAULT_TRIGGER = { enabled: true, dragThreshold: 8, deadZone: 58, size: 440 }
    const THEMES = ['dark', 'light', 'glass', 'pink']
    const DEFAULT_THEME = 'dark'
    const THEME_META = [
      {
        id: 'dark',
        nameKey: 'settings.themeDark',
        noteKey: 'settings.themeNoteDark',
        number: '01',
        swatch: 'linear-gradient(135deg,#22242a 50%,#737781 50%)',
        swatchRing: 'rgba(115,119,129,.26)',
      },
      {
        id: 'light',
        nameKey: 'settings.themeLight',
        noteKey: 'settings.themeNoteLight',
        number: '02',
        swatch: 'linear-gradient(135deg,#fafafa 50%,#aeb4bc 50%)',
        swatchRing: 'rgba(174,180,188,.3)',
      },
      {
        id: 'glass',
        nameKey: 'settings.themeGlass',
        noteKey: 'settings.themeNoteGlass',
        number: '03',
        swatch: 'linear-gradient(135deg,#b2f5ff,#326c91)',
        swatchRing: 'rgba(130,237,255,.26)',
      },
      {
        id: 'pink',
        nameKey: 'settings.themePink',
        noteKey: 'settings.themeNotePink',
        number: '04',
        swatch: 'linear-gradient(135deg,#ff4fa3,#ffb0d5)',
        swatchRing: 'rgba(255,114,189,.28)',
      },
    ]
    const THEME_BY_ID = new Map(THEME_META.map(theme => [theme.id, theme]))
    const AMBIENT_MOTES = Array.from({ length: 46 }, (_, i) => ({
      x: ((i * 127.1) % 997) / 997,
      y: ((i * 311.7) % 991) / 991,
      r: 1 + (i % 4) * 0.7,
      speed: 0.18 + (i % 7) * 0.035,
      seed: i * 2.41,
    }))
    const DRAG_START_DISTANCE = 6
    let WHEEL_UID = 0

    function normalizeTheme(raw) {
      // Unknown values and the legacy 'default' spelling both use Dark Classic.
      return THEMES.includes(raw) ? raw : DEFAULT_THEME
    }

    /* ------------------------------------------------------------------ */
    /* Copy                                                               */
    /* ------------------------------------------------------------------ */

    const EN = {
      'settings.nav': 'Wheel menu',
      'settings.title': 'Wheel menu',
      'settings.loading': 'Loading the saved layout…',
      'settings.autoSave': 'Changes save automatically',
      'settings.saved': 'Saved',
      'settings.saving': 'Saving…',
      'settings.localSave': 'Saved in this browser — Host storage is unavailable',
      'settings.localSource': 'Layout loaded from this browser',
      'settings.cell': 'Cell {n}',
      'settings.emptyType': 'Empty',
      'settings.commandType': 'DSH command',
      'settings.panelType': 'Plugin page',
      'settings.arguments': 'Arguments (optional)',
      'settings.argumentsHint': 'Appended after the command, for example: summarise the current plan',
      'settings.commandList': 'Available commands',
      'settings.commandSearch': 'Search commands',
      'settings.commandNeedSession':
        'Open a conversation first. The wheel reads the slash commands available to that conversation’s agent.',
      'settings.commandLoading': 'Loading the command catalog…',
      'settings.commandEmpty': 'No command is available in the current conversation.',
      'settings.commandError': 'The command catalog could not be loaded: {error}',
      'settings.commandUnavailable': 'Not offered by the current conversation',
      'settings.panelList': 'Open plugin pages',
      'settings.panelEmpty': 'No plugin page is detected yet. Open the plugin in DSH first; this list updates by itself.',
      'settings.panelLoading': 'Reading the open plugin pages…',
      'settings.panelError': 'Open plugin pages could not be read: {error}',
      'settings.panelManual': 'Panel ID',
      'settings.panelManualHint': 'If a page is missing from the list, type its main panel ID (for example, image-workbench).',
      'settings.triggerEnabled': 'Enable',
      'settings.triggerEnabledHint': 'A plain right-click without dragging is left to DSH’s own context menu.',
      'settings.dragDistance': 'Drag distance',
      'settings.dragDistanceHint': 'How far the pointer must move before the wheel opens (3–40 px).',
      'settings.deadZone': 'Centre dead zone',
      'settings.deadZoneHint': 'The neutral circle in the middle; releasing here runs nothing (36–110 px).',
      'settings.wheelSize': 'Wheel size',
      'settings.wheelSizeHint': 'Preferred diameter; the wheel shrinks to fit a small window (280–560 px).',
      'settings.resetTrigger': 'Reset trigger settings',
      'settings.appearance': 'Appearance',
      'settings.themeDark': 'Dark Classic',
      'settings.themeLight': 'Light Classic',
      'settings.themeGlass': 'Glacier Glass',
      'settings.themePink': 'Hot Pink',
      'settings.themeNoteDark': 'Graphite facets · hairline divisions · pointer hover highlight',
      'settings.themeNoteLight': 'Warm-white diffused light · hairline divisions · soft ambient shadow',
      'settings.themeNoteGlass':
        'Canvas ambient light · translucent gradients and backdrop blur · pointer-following highlights',
      'settings.themeNotePink': 'Canvas ribbons and particles · rose gradients · neon hover glow',
      'settings.currentTheme': 'Current theme · {name}',
      'settings.renderNotes': 'RENDER NOTES',
      'settings.appearanceHint':
        'Four wheel themes: Dark Classic, Light Classic, Glacier Glass and Hot Pink. Each theme restyles the wheel’s facets, strokes, hub and shadow; Glacier Glass and Hot Pink add a Canvas ambient stage here in Settings. That stage is a preview only: opening the wheel shows just the wheel over the current interface, without covering it with a backdrop. Changes save automatically.',
      'settings.emptyHelp': 'An empty cell closes the wheel without running anything.',
      'settings.doubleClickHint': 'Single-click to select a cell; double-click to configure it.',
      'settings.triggerSettings': 'Trigger settings',
      'settings.clearAll': 'Clear all cells',
      'settings.clearAllConfirm': 'Click again to clear',
      'settings.dialogTitle': 'Configure cell {n}',
      'settings.dialogSubtitleInner': 'Inner ring · {n}/8',
      'settings.dialogSubtitleOuter': 'Outer ring · {n}/16',
      'settings.chooseType': 'Choose what this cell does',
      'settings.customName': 'Custom name',
      'settings.cellNamePlaceholder': 'Name (leave empty for default)',
      'settings.typeShortcut': 'Custom shortcut',
      'settings.typeDshShortcut': 'DSH shortcut',
      'settings.typeCustom': 'Custom command',
      'settings.quickCommandType': 'Quick command',
      'settings.quickSwitchType': 'Quick switch',
      'settings.typeShortcutGroup': 'Shortcut',
      'settings.shortcutModeLabel': 'Shortcut type',
      'settings.commandModeLabel': 'Command type',
      'settings.switchModeLabel': 'Switch type',
      'settings.dragSwapHint': 'Drag a configured cell onto another cell to swap their positions.',
      'settings.dragChipHint': 'drop on a cell',
      'settings.save': 'Save',
      'settings.cancel': 'Cancel',
      'settings.close': 'Close',
      'settings.help': 'Help',
      'settings.shortcutRecord': 'Record shortcut',
      'settings.shortcutRerecord': 'Record again',
      'settings.shortcutStop': 'Stop recording',
      'settings.shortcutRecording': 'Press a shortcut… (Esc to cancel)',
      'settings.shortcutRecordIdle': 'Click to record a shortcut',
      'settings.shortcutClear': 'Clear shortcut',
      'settings.shortcutNote': 'When this cell is chosen, the key combination is sent to DSH. Use at least one modifier or a function key.',
      'settings.shortcutInvalid': 'Use at least Ctrl, Alt, Shift, or Meta, or a function key.',
      'settings.shortcutDanger': 'Shortcuts are sent immediately and can trigger DSH actions. Configure them deliberately.',
      'settings.shortcutList': 'DSH shortcuts',
      'settings.shortcutSearch': 'Search a function or shortcut',
      'settings.shortcutEmpty': 'No DSH shortcut is available in this window.',
      'settings.shortcutUnavailable': 'That DSH shortcut is not available right now.',
      'settings.shortcutNone': 'Not bound',
      'settings.shortcutIntro': 'Choose any shortcut DSH has registered. The cell runs that function directly and always follows the current DSH binding.',
      'settings.shortcutCustomNote': 'Records a key combination and sends it when the cell is chosen (Web GUI). To run an existing DSH function directly, choose DSH shortcut above.',
      'settings.customLabel': 'Custom command or text',
      'settings.customPlaceholder': 'Type the command or text to fill into the composer…',
      'settings.customNote': 'Commands and custom text are only placed in the input box. Nothing runs until you press Enter. When the box already has a message, custom text is appended instead of overwriting it; DSH commands still require an empty box.',
      'settings.commandsAllFill': 'All commands are filled into the input box for confirmation.',
      'settings.triggerDialogTitle': 'Wheel trigger',
      'settings.triggerDialogSubtitle': 'Changes save automatically.',
      'settings.configSubtitle':
        'Hold the right mouse button and drag to open the wheel. Quick command fills commands and custom text into the composer for you to confirm, or inserts a plugin mention; plugin pages, Quick switch branches, and window actions run on release.',
      'wheel.idleTitle': 'Drag to choose',
      'wheel.idleHint': 'Release to close',
      'wheel.emptyTitle': 'Empty cell',
      'wheel.emptyHint': 'Release to close',
      'wheel.commandKind': 'Command',
      'wheel.panelKind': 'Plugin page',
      'wheel.shortcutKind': 'Shortcut',
      'wheel.customKind': 'Custom command',
      'wheel.fill': 'Release to fill · nothing runs',
      'wheel.trigger': 'Release to trigger',
      'wheel.open': 'Release to open',
      'toast.commandFilled': 'Filled /{name} — press Enter to run it (nothing ran automatically)',
      'toast.customFilled': 'Filled the custom command — press Enter to send it (nothing ran automatically)',
      'toast.customAppended': 'Appended the custom command to the composer — press Enter to send it (nothing ran automatically)',
      'toast.fillFailed': 'Could not fill {name} into the composer: {error}',
      'toast.shortcutSent': 'Sent {keys} to DSH',
      'toast.shortcutFailed': 'Could not send the shortcut: {error}',
      'toast.shortcutDesktopUnavailable': 'Custom shortcuts work only in the Web GUI. Choose a DSH shortcut for the Desktop app.',
      'toast.shortcutRan': 'Ran “{name}”',
      'toast.shortcutUnavailable': 'That DSH shortcut is no longer available.',
      'toast.composerUnavailable': 'The composer is unavailable. Open a conversation first.',
      'toast.commandNeedsConversation':
        'Open the conversation before using a command — commands are filled into the visible composer.',
      'toast.panelUnavailable': 'This plugin page is no longer available. Open the plugin in DSH first.',
      'toast.composerBusy': 'The composer is busy, so {name} was not filled. Try again after the current submission settles.',
      'toast.composerNotEmpty': 'The composer already has a message, so {name} was not filled. Clear it and try again.',
      'toast.noSession': 'Open a conversation before using a command.',
      'toast.panelOpened': 'Opened {name}',
      'toast.panelFailed': 'Could not open {name}: {error}',
      'toast.remoteUnavailable': 'The command catalog service is not available in this window.',
      'command.label.goal': 'Goal',
      'command.label.plan': 'Plan',
      'command.label.feedback': 'Feedback',
      'command.label.compact': 'Compact',
      'command.label.permission': 'Permission',
      'command.label.export': 'Export',
      'command.desc.goal': 'Set or view the goal for a long-running task',
      'command.desc.plan': 'Enter or leave plan mode',
      'command.desc.feedback': 'Record feedback about this session',
      'command.desc.compact': 'Compact older conversation history',
      'command.desc.permission': 'Switch the permission preset (sandbox mode + approval policy)',
      'command.desc.export': 'Download this Session log as a ZIP archive',
      'settings.commandMentionButton': '＋ @ plugin',
      'settings.commandMentionSearch': 'Search installed plugins to mention',
      'settings.commandMentionEmpty': 'No installed plugin is available to mention.',
      'settings.commandMentionNote':
        'Inserts a plugin reference into the text. When the text is sent, the agent receives the referenced plugin metadata.',
      'settings.permissionType': 'Switch permission',
      'settings.permissionList': 'Permission presets',
      'settings.permissionLoading': 'Loading permission presets…',
      'settings.permissionEmpty': 'No permission preset is available in this window.',
      'settings.permissionError': 'The permission presets could not be loaded: {error}',
      'settings.permissionUnavailable': 'Not offered by the current Host',
      'settings.permissionNeedSession':
        'Open a conversation to see the current permission; the wheel switches the open conversation’s preset.',
      'settings.permissionCurrent': 'Current permission: {name}',
      'settings.permissionCurrentShort': 'Current',
      'settings.permissionCurrentUnknown': 'Current permission: unavailable',
      'settings.permissionNote':
        'Switching takes effect immediately for the current conversation. The wheel bypasses the composer and DSH’s own permission confirmation.',
      'settings.permissionDangerNote':
        'The wheel switches permissions without DSH’s own risk confirmation, including Full access and Auto review. Configure these presets deliberately.',
      'settings.modeType': 'Switch mode',
      'settings.modeList': 'Modes',
      'settings.modeLoading': 'Loading modes…',
      'settings.modeEmpty': 'No mode is available in this window.',
      'settings.modeError': 'The modes could not be loaded: {error}',
      'settings.modeUnavailable': 'Not offered by the current Host',
      'settings.modeNeedSession':
        'Open a conversation to see the current mode; the wheel switches the open conversation’s mode.',
      'settings.modeCurrent': 'Current mode: {name}',
      'settings.modeCurrentShort': 'Current',
      'settings.modeCurrentUnknown': 'Current mode: unavailable',
      'settings.modeLockedNote':
        'This conversation has already started under its mode, so the mode can no longer change. The cell can still be used for a new conversation.',
      'settings.modeNote':
        'Switching takes effect immediately for the current conversation before its first turn. The wheel skips the composer and its confirmation.',
      'mode.standard': 'Standard mode',
      'mode.chat': 'Chat mode',
      'mode.ptc': 'PTC mode',
      'mode.minimal': 'Minimal mode',
      'mode.cordis': 'Creator mode',
      'mode.desc.standard':
        'Work with code, files, and information. Suitable for most tasks, with search, editing, terminal commands, and other tools available as needed.',
      'mode.desc.chat':
        'A conversation close to DeepSeek Chat on the web. It searches the web and reads links as needed, and does not read or change files or run commands.',
      'mode.desc.ptc':
        'Includes all Standard mode capabilities. Better suited to tasks that call tools in batches and then filter, organize, deduplicate, count, or summarize the results.',
      'mode.desc.minimal':
        'The agent uses a terminal and image reading, with context compaction. Useful for testing and comparing its basic performance.',
      'mode.desc.cordis':
        'Customize DSH through conversation. Let the agent write plugins that add features or UI, or combine tools and prompts to create your own mode.',
      'preset.readOnly': 'Read Only',
      'preset.workspaceWrite': 'Workspace Write',
      'preset.fullAccess': 'Full access',
      'preset.auto': 'Auto review',
      'preset.autoDescription':
        'Run without a sandbox; an experimental same-model review runs before every native tool call and PTC inner call.',
      'preset.custom': 'Custom',
      'settings.pluginRefType': 'Plugin mention (@ plugin)',
      'settings.pluginRefList': 'Installed plugins',
      'settings.pluginRefSearch': 'Search plugins',
      'settings.pluginRefLoading': 'Reading installed plugins…',
      'settings.pluginRefEmpty': 'No installed plugin is available to mention.',
      'settings.pluginRefError': 'Installed plugins could not be read: {error}',
      'settings.pluginRefManual': 'Plugin package name',
      'settings.pluginRefManualHint':
        'If a plugin is missing from the list, type its package name (for example, dsh-wheel-menu).',
      'settings.pluginRefUnavailable': 'This plugin is not installed in the current profile.',
      'settings.pluginRefUnsupported': 'Plugin mentions are not available in this window.',
      'settings.pluginRefInvalid': 'Enter a valid npm package name.',
      'settings.pluginRefNote':
        'Release to insert an @plugin reference into the composer. The agent receives the plugin metadata with the message; nothing is sent automatically.',
      'settings.typeWindowGroup': 'Window',
      'settings.windowModeLabel': 'Window action',
      'settings.typeWindowMinimize': 'Minimize the DSH window',
      'settings.typeWindowMaximize': 'Maximize / restore the DSH window',
      'settings.windowNote':
        'Window control works only in the Windows DSH Desktop app. In the Web GUI the cell reports that it is unavailable.',
      'wheel.permissionKind': 'Permission',
      'wheel.modeKind': 'Mode',
      'wheel.pluginRefKind': 'Plugin mention',
      'wheel.windowKind': 'Window',
      'wheel.permissionHint': 'Release to switch permission',
      'wheel.modeHint': 'Release to switch mode',
      'wheel.pluginRefHint': 'Release to insert @plugin',
      'wheel.windowHint': 'Release to control the window',
      'toast.permissionSwitched': 'Switched the permission to “{name}”',
      'toast.permissionAlready': 'The permission is already “{name}”',
      'toast.permissionFailed': 'Could not switch the permission: {error}',
      'toast.permissionUnavailable': 'Permission switching is not available in this window.',
      'toast.modeSwitched': 'Switched the mode to “{name}”',
      'toast.modeAlready': 'The mode is already “{name}”',
      'toast.modeFailed': 'Could not switch the mode: {error}',
      'toast.modeUnavailable': 'Mode switching is not available in this window.',
      'toast.modeLocked':
        'This conversation has already started under its mode, so its mode can no longer change.',
      'toast.modeNeedSession': 'Open a conversation before switching modes.',
      'toast.pluginInserted': 'Inserted @{name} into the composer',
      'toast.pluginInsertedLegacy':
        'Filled @{name} into the composer — press Enter to send it (nothing ran automatically)',
      'toast.pluginInsertFailed': 'Could not insert @{name} into the composer: {error}',
      'toast.pluginUnavailable': 'This plugin is no longer installed in the current profile.',
      'toast.pluginInsertUnavailable': 'Plugin mentions are not available in this window.',
      'toast.windowMinimized': 'Minimized the DSH window',
      'toast.windowMaximized': 'Maximized the DSH window',
      'toast.windowRestored': 'Restored the DSH window',
      'toast.windowUnsupported': 'Window control works only in the Windows DSH Desktop app.',
      'toast.windowNotFound':
        'No DSH window was found to control. Open or restore the DSH Desktop window and try again.',
      'toast.windowFailed': 'Could not control the DSH window: {error}',
    }

    const ZH = {
      'settings.nav': '轮盘菜单',
      'settings.title': '轮盘菜单',
      'settings.loading': '正在载入已保存的布局…',
      'settings.autoSave': '更改会自动保存',
      'settings.saved': '已保存',
      'settings.saving': '保存中…',
      'settings.localSave': '已保存到浏览器（宿主持久化不可用）',
      'settings.localSource': '布局来自浏览器本地存储',
      'settings.cell': '第 {n} 格',
      'settings.emptyType': '空白',
      'settings.commandType': 'DSH 命令',
      'settings.panelType': '插件页面',
      'settings.arguments': '参数（可选）',
      'settings.argumentsHint': '会接在命令后面，例如：总结一下当前进度',
      'settings.commandList': '可用命令',
      'settings.commandSearch': '搜索命令',
      'settings.commandNeedSession': '请先打开一个对话。轮盘会读取该对话 Agent 当前可用的斜杠命令。',
      'settings.commandLoading': '正在载入命令列表…',
      'settings.commandEmpty': '当前对话没有可用命令。',
      'settings.commandError': '命令列表加载失败：{error}',
      'settings.commandUnavailable': '当前对话未提供此命令',
      'settings.panelList': '已打开的插件页面',
      'settings.panelEmpty': '还没有检测到插件页面。请先在 DSH 中打开该插件；这个列表会自动更新。',
      'settings.panelLoading': '正在读取已打开的插件页面…',
      'settings.panelError': '插件页面读取失败：{error}',
      'settings.panelManual': '面板 ID',
      'settings.panelManualHint': '如果列表里没有目标页面，可以直接填写主面板 ID（例如 image-workbench）。',
      'settings.triggerEnabled': '启用',
      'settings.triggerEnabledHint': '不拖动的单击右键仍交给 DSH 自己的右键菜单处理。',
      'settings.dragDistance': '拖动距离',
      'settings.dragDistanceHint': '按住右键移动多少像素后展开轮盘（3–40 px）。',
      'settings.deadZone': '中心空白区',
      'settings.deadZoneHint': '中间不选中任何格子的圆形区域；在此松开不执行操作（36–110 px）。',
      'settings.wheelSize': '轮盘大小',
      'settings.wheelSizeHint': '期望的直径；窗口较小时会自动缩小（280–560 px）。',
      'settings.resetTrigger': '恢复默认触发设置',
      'settings.appearance': '外观方案',
      'settings.themeDark': '深色经典',
      'settings.themeLight': '浅色经典',
      'settings.themeGlass': '冰川玻璃',
      'settings.themePink': '猛男粉',
      'settings.themeNoteDark': '双环 SVG 扇区 · 石墨明暗分层 · 指针悬停提亮',
      'settings.themeNoteLight': '暖白漫反射 · 细线分区 · 柔和环境阴影',
      'settings.themeNoteGlass': 'Canvas 环境光 · 透光渐变与背景模糊 · 指针追光与折射感高光',
      'settings.themeNotePink': 'Canvas 丝带流光与粒子 · 玫粉渐层 · 悬停霓虹辉光',
      'settings.currentTheme': '当前主题 · {name}',
      'settings.renderNotes': 'RENDER NOTES',
      'settings.appearanceHint':
        '四套轮盘主题：深色经典、浅色经典、冰川玻璃和猛男粉。每套主题都会改变轮盘的切面、描边、中心圆盘与投影；冰川玻璃和猛男粉还会在设置页的预览舞台中显示 Canvas 环境光、丝带与粒子。预览舞台只用于看效果：实际打开轮盘时只显示悬浮轮盘，不绘制全屏背景，也不会遮住当前界面。切换会自动保存。',
      'settings.emptyHelp': '空白格只用于留白；在它上面松开不会执行任何功能。',
      'settings.doubleClickHint': '单击选中格子，双击打开配置。',
      'settings.triggerSettings': '触发设置',
      'settings.clearAll': '清空全部',
      'settings.clearAllConfirm': '再点一次确认',
      'settings.dialogTitle': '配置第 {n} 格',
      'settings.dialogSubtitleInner': '内圈 · {n}/8',
      'settings.dialogSubtitleOuter': '外圈 · {n}/16',
      'settings.chooseType': '选择这个格子要做什么',
      'settings.customName': '自定义名称',
      'settings.cellNamePlaceholder': '名称（留空显示默认内容）',
      'settings.typeShortcut': '自定义快捷键',
      'settings.typeDshShortcut': 'DSH 快捷键',
      'settings.typeCustom': '自定义命令',
      'settings.quickCommandType': '便捷命令',
      'settings.quickSwitchType': '便捷切换',
      'settings.typeShortcutGroup': '快捷键',
      'settings.shortcutModeLabel': '快捷键类型',
      'settings.commandModeLabel': '命令类型',
      'settings.switchModeLabel': '切换类型',
      'settings.dragSwapHint': '按住任意已配置的格子拖到另一个格子，即可交换两者的位置。',
      'settings.dragChipHint': '拖到目标格松开',
      'settings.save': '保存',
      'settings.cancel': '取消',
      'settings.close': '关闭',
      'settings.help': '帮助',
      'settings.shortcutRecord': '录制快捷键',
      'settings.shortcutRerecord': '重新录制',
      'settings.shortcutStop': '取消录制',
      'settings.shortcutRecording': '请按快捷键…（Esc 取消）',
      'settings.shortcutRecordIdle': '点击开始录制快捷键',
      'settings.shortcutClear': '清除快捷键',
      'settings.shortcutNote': '选中该格时会把按键组合发送给 DSH。请至少使用一个修饰键或功能键。',
      'settings.shortcutInvalid': '请至少使用 Ctrl / Alt / Shift / Meta 之一，或使用 F1–F12。',
      'settings.shortcutDanger': '快捷键会直接发送，可能触发 DSH 动作，请谨慎配置。',
      'settings.shortcutList': 'DSH 快捷键',
      'settings.shortcutSearch': '搜索功能或快捷键',
      'settings.shortcutEmpty': '当前窗口没有可用的 DSH 快捷键。',
      'settings.shortcutUnavailable': '该 DSH 快捷键当前不可用。',
      'settings.shortcutNone': '未绑定',
      'settings.shortcutIntro': '从下方选择 DSH 已注册的功能。选中该格时会直接执行该功能，并始终跟随 DSH 当前的快捷键绑定。',
      'settings.shortcutCustomNote': '录制一组按键，选中该格时发送给 DSH（仅 Web GUI）。若要直接执行 DSH 已有功能，请在上方把类型切换为「DSH 快捷键」。',
      'settings.customLabel': '自定义命令 / 文本',
      'settings.customPlaceholder': '输入要填入输入框的命令或文本…',
      'settings.customNote': '命令和自定义文本都只会填入输入框，按 Enter 才会运行。输入框已有消息时，自定义文本会追加到末尾；DSH 命令仍要求输入框为空。',
      'settings.commandsAllFill': '所有命令都会填入输入框，确认后按 Enter 运行。',
      'settings.triggerDialogTitle': '轮盘触发方式',
      'settings.triggerDialogSubtitle': '更改会自动保存。',
      'settings.configSubtitle':
        '按住鼠标右键拖动展开轮盘。「便捷命令」把命令和自定义文本填入输入框，确认后按 Enter 运行，或插入插件引用；插件页面、「便捷切换」和窗口控制会在松开时执行。',
      'wheel.idleTitle': '拖动选择',
      'wheel.idleHint': '松开关闭',
      'wheel.emptyTitle': '空白格',
      'wheel.emptyHint': '松开关闭',
      'wheel.commandKind': '命令',
      'wheel.panelKind': '插件页面',
      'wheel.shortcutKind': '快捷键',
      'wheel.customKind': '自定义命令',
      'wheel.fill': '松手填入 · 不会执行',
      'wheel.trigger': '松开触发',
      'wheel.open': '松开打开',
      'toast.commandFilled': '已把 /{name} 填入输入框，按 Enter 运行（不会自动执行）',
      'toast.customFilled': '已把自定义命令填入输入框，按 Enter 发送（不会自动执行）',
      'toast.customAppended': '已把自定义命令追加到输入框，按 Enter 发送（不会自动执行）',
      'toast.fillFailed': '无法把 {name} 填入输入框：{error}',
      'toast.shortcutSent': '已向 DSH 发送 {keys}',
      'toast.shortcutFailed': '快捷键发送失败：{error}',
      'toast.shortcutDesktopUnavailable': '自定义快捷键仅支持 Web GUI；桌面版请改用 DSH 快捷键。',
      'toast.shortcutRan': '已执行「{name}」',
      'toast.shortcutUnavailable': '该 DSH 快捷键已不可用。',
      'toast.composerUnavailable': '当前没有可用的输入框，请先打开一个对话。',
      'toast.commandNeedsConversation': '请先回到对话再使用命令：命令会填入当前可见的输入框。',
      'toast.panelUnavailable': '该插件页面当前不可用，请先在 DSH 中打开该插件。',
      'toast.composerBusy': '输入框正在提交，未填入 {name}；请稍后再试。',
      'toast.composerNotEmpty': '输入框已有消息，未填入 {name}；请先清空输入框再试。',
      'toast.noSession': '请先打开一个对话再使用命令。',
      'toast.panelOpened': '已打开 {name}',
      'toast.panelFailed': '无法打开 {name}：{error}',
      'toast.remoteUnavailable': '当前窗口没有可用的命令目录服务。',
      'command.label.goal': '目标',
      'command.label.plan': '计划',
      'command.label.feedback': '反馈',
      'command.label.compact': '压缩',
      'command.label.permission': '权限',
      'command.label.export': '下载日志',
      'command.desc.goal': '设置或查看长期任务目标',
      'command.desc.plan': '进入或退出计划模式',
      'command.desc.feedback': '发送关于当前会话的反馈',
      'command.desc.compact': '压缩以上对话内容',
      'command.desc.permission': '切换权限预设（沙箱模式与审批策略）',
      'command.desc.export': '将当前会话内容导出为 ZIP',
      'settings.commandMentionButton': '＋ @ 插件',
      'settings.commandMentionSearch': '搜索要 @ 的已安装插件',
      'settings.commandMentionEmpty': '没有可 @ 的已安装插件。',
      'settings.commandMentionNote': '把插件引用插入到当前文本；发送后，智能体会收到被引用插件的信息。',
      'settings.permissionType': '切换权限',
      'settings.permissionList': '权限预设',
      'settings.permissionLoading': '正在载入权限预设…',
      'settings.permissionEmpty': '当前窗口没有可用的权限预设。',
      'settings.permissionError': '权限预设加载失败：{error}',
      'settings.permissionUnavailable': '当前 Host 未提供此预设',
      'settings.permissionNeedSession': '请先打开一个对话，才能查看当前权限并由轮盘切换。',
      'settings.permissionCurrent': '当前权限：{name}',
      'settings.permissionCurrentShort': '当前',
      'settings.permissionCurrentUnknown': '当前权限：不可用',
      'settings.permissionNote': '切换会立即作用于当前对话；轮盘不会经过输入框，也不会弹出 DSH 自带的权限确认。',
      'settings.permissionDangerNote': '通过轮盘切换权限不会经过 DSH 自带的风险确认，完全权限和自动审查会直接生效；请只在不会误触的格子上配置。',
      'settings.modeType': '切换模式',
      'settings.modeList': '可用模式',
      'settings.modeLoading': '正在载入模式…',
      'settings.modeEmpty': '当前窗口没有可用的模式。',
      'settings.modeError': '模式加载失败：{error}',
      'settings.modeUnavailable': '当前 Host 未提供此模式',
      'settings.modeNeedSession': '请先打开一个对话，才能查看当前模式并由轮盘切换。',
      'settings.modeCurrent': '当前模式：{name}',
      'settings.modeCurrentShort': '当前',
      'settings.modeCurrentUnknown': '当前模式：不可用',
      'settings.modeLockedNote': '当前对话已在所选模式下开始，模式不能再更改；该格仍可用于新对话。',
      'settings.modeNote': '切换会立即作用于当前对话；轮盘会跳过输入框和确认步骤。',
      'mode.standard': '标准模式',
      'mode.chat': '聊天模式',
      'mode.ptc': 'PTC 模式',
      'mode.minimal': '极简模式',
      'mode.cordis': '创造模式',
      'mode.desc.standard': '处理代码、文件和资料，适合大多数任务。Agent 会按需使用检索、编辑和终端等工具。',
      'mode.desc.chat': '接近 DeepSeek 网页端的对话体验：按需联网搜索、阅读链接后作答。不读写文件，也不运行命令。',
      'mode.desc.ptc': '包含标准模式的所有能力，更适合批量调用工具，并对结果进行筛选、整理、去重、统计或汇总的任务。',
      'mode.desc.minimal': 'Agent 使用终端和图片读取工具，并支持上下文压缩，适合测试和对比其基础表现。',
      'mode.desc.cordis': '用对话定制 DSH：让 Agent 编写插件，添加新功能或界面；也能组合工具和提示词，创建自己的模式。',
      'preset.readOnly': '仅可查看',
      'preset.workspaceWrite': '工作区内修改',
      'preset.fullAccess': '完全权限',
      'preset.auto': '自动审查',
      'preset.autoDescription': '无沙箱运行；每次原生工具调用和 PTC 内层调用前由同一模型进行实验性审查。',
      'preset.custom': '自定义',
      'settings.pluginRefType': '插件引用（@插件）',
      'settings.pluginRefList': '已安装的插件',
      'settings.pluginRefSearch': '搜索插件',
      'settings.pluginRefLoading': '正在读取已安装的插件…',
      'settings.pluginRefEmpty': '没有可 @ 的已安装插件。',
      'settings.pluginRefError': '已安装插件读取失败：{error}',
      'settings.pluginRefManual': '插件包名',
      'settings.pluginRefManualHint': '如果列表里没有目标插件，可以直接填写包名（例如 dsh-wheel-menu）。',
      'settings.pluginRefUnavailable': '当前 profile 中未安装此插件。',
      'settings.pluginRefUnsupported': '当前窗口不支持插件引用。',
      'settings.pluginRefInvalid': '请输入有效的 npm 包名。',
      'settings.pluginRefNote': '松开后会把 @插件 引用插入输入框。发送消息时智能体会收到插件信息；不会自动发送。',
      'settings.typeWindowGroup': '窗口',
      'settings.windowModeLabel': '窗口动作',
      'settings.typeWindowMinimize': '最小化 DSH 窗口',
      'settings.typeWindowMaximize': '最大化 / 还原 DSH 窗口',
      'settings.windowNote': '窗口控制仅在 Windows 版 DSH 桌面应用内可用；Web 界面会提示不可用。',
      'wheel.permissionKind': '权限',
      'wheel.modeKind': '模式',
      'wheel.pluginRefKind': '插件引用',
      'wheel.windowKind': '窗口',
      'wheel.permissionHint': '松开切换权限',
      'wheel.modeHint': '松开切换模式',
      'wheel.pluginRefHint': '松开插入 @插件',
      'wheel.windowHint': '松开控制窗口',
      'toast.permissionSwitched': '已切换权限为「{name}」',
      'toast.permissionAlready': '当前权限已是「{name}」',
      'toast.permissionFailed': '切换权限失败：{error}',
      'toast.permissionUnavailable': '当前窗口不支持切换权限。',
      'toast.modeSwitched': '已切换模式为「{name}」',
      'toast.modeAlready': '当前模式已是「{name}」',
      'toast.modeFailed': '切换模式失败：{error}',
      'toast.modeUnavailable': '当前窗口不支持切换模式。',
      'toast.modeLocked': '当前对话已在所选模式下开始，不能再切换模式。',
      'toast.modeNeedSession': '请先打开一个对话再切换模式。',
      'toast.pluginInserted': '已在输入框插入 @{name}',
      'toast.pluginInsertedLegacy': '已把 @{name} 填入输入框，按 Enter 发送（不会自动执行）',
      'toast.pluginInsertFailed': '无法插入 @{name}：{error}',
      'toast.pluginUnavailable': '该插件已不在当前 profile 中，无法引用。',
      'toast.pluginInsertUnavailable': '当前窗口不支持插件引用。',
      'toast.windowMinimized': '已最小化 DSH 窗口',
      'toast.windowMaximized': '已最大化 DSH 窗口',
      'toast.windowRestored': '已还原 DSH 窗口',
      'toast.windowUnsupported': '窗口控制仅支持 Windows 版 DSH 桌面应用。',
      'toast.windowNotFound': '找不到可控制的 DSH 窗口；请先打开或恢复 DSH 桌面窗口后再试。',
      'toast.windowFailed': '窗口控制失败：{error}',
    }

    /* ------------------------------------------------------------------ */
    /* Stores and runtime                                                 */
    /* ------------------------------------------------------------------ */

    function createStore(initial) {
      let value = initial
      const listeners = new Set()
      return {
        get() {
          return value
        },
        set(next) {
          if (Object.is(next, value)) return
          value = next
          for (const listener of [...listeners]) {
            try {
              listener()
            } catch (error) {
              console.error('[wheel-menu] store listener failed', error)
            }
          }
        },
        subscribe(listener) {
          listeners.add(listener)
          return () => {
            listeners.delete(listener)
          }
        },
      }
    }

    function useStore(store) {
      return useSyncExternalStore(store.subscribe, store.get, store.get)
    }

    function clamp(value, min, max) {
      return Math.min(max, Math.max(min, value))
    }

    function numberOr(value, fallback) {
      const number = Number(value)
      return Number.isFinite(number) ? number : fallback
    }

    function emptyCell() {
      return { type: 'empty', id: '', args: '' }
    }

    function normalizeShortcut(raw) {
      if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null
      const code = typeof raw.code === 'string' ? raw.code.slice(0, 60) : ''
      const key = typeof raw.key === 'string' ? raw.key.slice(0, 30) : ''
      if (code === '' && key === '') return null
      return {
        code,
        key,
        ctrl: raw.ctrl === true,
        alt: raw.alt === true,
        shift: raw.shift === true,
        meta: raw.meta === true,
      }
    }

    function formatShortcut(keys) {
      const shortcut = normalizeShortcut(keys)
      if (shortcut === null) return ''
      const parts = []
      if (shortcut.ctrl) parts.push('Ctrl')
      if (shortcut.alt) parts.push('Alt')
      if (shortcut.shift) parts.push('Shift')
      if (shortcut.meta) parts.push('Meta')
      let key = shortcut.key
      if (key === '' || key === 'Unidentified') {
        key = shortcut.code.replace(/^Key/u, '').replace(/^Digit/u, '')
      }
      if (key === ' ') key = 'Space'
      if (key.length === 1) key = key.toUpperCase()
      parts.push(key || '?')
      return parts.join('+')
    }

    function customCellText(cell) {
      if (!cell || cell.type !== 'custom' || typeof cell.text !== 'string') return ''
      return cell.text
        .split(/\r?\n/u)[0]
        .replace(/\s+/gu, ' ')
        .trim()
        .slice(0, 160)
    }

    function isEmptyCell(cell) {
      if (!cell || cell.type === 'empty') return true
      if (
        cell.type === 'command' ||
        cell.type === 'panel' ||
        cell.type === 'pluginRef' ||
        cell.type === 'permission' ||
        cell.type === 'mode'
      ) {
        return !cell.id
      }
      if (cell.type === 'shortcut') return normalizeShortcut(cell.keys) === null
      if (cell.type === 'dshShortcut') return typeof cell.id !== 'string' || cell.id === ''
      if (cell.type === 'custom') return customCellText(cell) === ''
      if (WINDOW_TYPES.has(cell.type)) return false
      return true
    }

    function defaultConfig() {
      return {
        version: 1,
        skin: DEFAULT_THEME,
        trigger: { ...DEFAULT_TRIGGER },
        cells: Array.from({ length: CELL_COUNT }, emptyCell),
        seededPanels: false,
        seededCommands: false,
      }
    }

    function normalizeCell(raw) {
      if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return emptyCell()
      const type = CELL_TYPES.includes(raw.type) ? raw.type : 'empty'
      if (type === 'empty') return emptyCell()
      const label = typeof raw.label === 'string' ? raw.label.trim().slice(0, 80) : ''
      if (type === 'shortcut') {
        return { type, keys: normalizeShortcut(raw.keys), label }
      }
      if (type === 'dshShortcut') {
        const id = typeof raw.id === 'string' ? raw.id.trim().slice(0, 300) : ''
        return { type, id, label }
      }
      if (type === 'custom') {
        const text = typeof raw.text === 'string' ? raw.text.slice(0, 4000) : ''
        return { type, text, label }
      }
      if (WINDOW_TYPES.has(type)) {
        return { type, label }
      }
      if (type === 'permission') {
        const id = typeof raw.id === 'string' ? raw.id.trim().slice(0, 100) : ''
        return { type, id, label }
      }
      if (type === 'mode') {
        const id = typeof raw.id === 'string' ? raw.id.trim().slice(0, 100) : ''
        return { type, id, label }
      }
      if (type === 'pluginRef') {
        const id = typeof raw.id === 'string' ? raw.id.trim().slice(0, 300) : ''
        return { type, id, label }
      }
      const id = typeof raw.id === 'string' ? raw.id.trim().slice(0, 300) : ''
      const args = typeof raw.args === 'string' ? raw.args.slice(0, 2000) : ''
      return { type, id, args, label }
    }

    function normalizeConfig(raw) {
      const base = defaultConfig()
      if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return base
      const trigger = raw.trigger !== null && typeof raw.trigger === 'object' ? raw.trigger : {}
      base.trigger = {
        enabled: trigger.enabled !== false,
        dragThreshold: clamp(Math.round(numberOr(trigger.dragThreshold, DEFAULT_TRIGGER.dragThreshold)), 3, 40),
        deadZone: clamp(Math.round(numberOr(trigger.deadZone, DEFAULT_TRIGGER.deadZone)), 36, 110),
        size: clamp(Math.round(numberOr(trigger.size, DEFAULT_TRIGGER.size)), 280, 560),
      }
      base.skin = normalizeTheme(raw.skin)
      if (Array.isArray(raw.cells) && raw.cells.length === CELL_COUNT) {
        base.cells = raw.cells.map(normalizeCell)
      }
      base.seededPanels = raw.seededPanels === true
      base.seededCommands = raw.seededCommands === true
      return base
    }

    const runtime = {
      ctx: null,
      t: null,
      lang: 'en',
      disposed: false,
      config: createStore(defaultConfig()),
      source: createStore({ status: 'loading', error: null }),
      save: createStore({ status: 'idle', error: null }),
      commands: createStore({ status: 'idle', sessionId: null, items: [], error: null }),
      permissionCatalog: createStore({ status: 'idle', items: [], defaultPreset: null, error: null }),
      permissionCurrent: createStore(null),
      modeCatalog: createStore({ status: 'idle', items: [], error: null }),
      modeCurrent: createStore({ value: null, selectable: null }),
      plugins: createStore({ status: 'idle', items: [], error: null }),
      panels: createStore({ status: 'loading', items: [], error: null }),
      localeTick: createStore(0),
      toast: createStore(null),
      shortcutCatalog: createStore([]),
      shortcuts: null,
      sessionId: null,
      closeSettings: null,
      configLoaded: false,
      saving: false,
      saveAgain: false,
      saveTimer: null,
      saveRetryTimer: null,
      saveRetryDone: false,
      toastTimer: null,
      commandsInFlight: null,
      permissionsInFlight: null,
      modesInFlight: null,
      pluginsInFlight: null,
      permissionWatch: null,
      modeWatch: null,
      modeComposed: null,
      modeComposedInFlight: null,
    }

    function langOf(ctx) {
      try {
        const snapshot = ctx.locale.getLocale()
        if (snapshot && typeof snapshot.active === 'string' && snapshot.active !== '') return snapshot.active
      } catch {
        // fall through
      }
      return (typeof navigator !== 'undefined' && navigator.language) || 'en'
    }

    function translate(key, vars) {
      if (typeof runtime.t === 'function') {
        try {
          const translated = runtime.t(key, vars)
          if (typeof translated === 'string' && translated !== '' && translated !== key) return translated
        } catch {
          // fall through to the local dictionaries
        }
      }
      const dictionary = /^zh/iu.test(runtime.lang) ? ZH : EN
      let text = dictionary[key] ?? EN[key] ?? key
      if (vars !== undefined) {
        for (const [name, value] of Object.entries(vars)) {
          text = text.split('{' + name + '}').join(String(value))
        }
      }
      return text
    }

    function textError(error) {
      if (error === null || error === undefined) return 'unknown error'
      if (typeof error === 'string') return error
      if (typeof error.message === 'string' && error.message !== '') return error.message
      return String(error)
    }

    function isChineseLocale() {
      return /^zh/iu.test(runtime.lang)
    }

    function builtinCommandKey(command) {
      if (!command || typeof command !== 'object') return undefined
      if (typeof command.definitionId === 'string' && command.definitionId !== '') {
        return BUILTIN_BY_DEFINITION.get(command.definitionId)
      }
      return typeof command.name === 'string' ? BUILTIN_BY_NAME.get(command.name) : undefined
    }

    function builtinFace(key) {
      const command = BUILTIN_COMMANDS[key]
      return {
        builtinKey: key,
        name: command.en,
        label: translate('command.label.' + key),
        description: translate('command.desc.' + key),
        token: isChineseLocale() ? command.zh : command.en,
      }
    }

    function commandFace(command) {
      const empty = { builtinKey: undefined, name: '', label: '', description: '', token: '' }
      if (!command || typeof command !== 'object') return empty
      const key = builtinCommandKey(command)
      if (key !== undefined) return builtinFace(key)
      const name = typeof command.name === 'string' ? command.name : ''
      return {
        builtinKey: undefined,
        name,
        label: name,
        description: typeof command.description === 'string' ? command.description : '',
        token: name,
      }
    }

    function commandFaceForCell(cell) {
      const id = cell && typeof cell.id === 'string' ? cell.id : ''
      if (id === '') return commandFace(null)
      const command = runtime.commands.get().items.find(item => item.name === id)
      if (command !== undefined) return commandFace(command)
      const key = BUILTIN_BY_NAME.get(id)
      if (key !== undefined) return builtinFace(key)
      return { builtinKey: undefined, name: id, label: id, description: '', token: id }
    }

    function commandSearchText(command) {
      const face = commandFace(command)
      const values = [
        command && command.name,
        command && command.description,
        command && command.input && command.input.hint,
        face.label,
        face.description,
        face.token,
      ]
      if (face.builtinKey !== undefined) {
        const key = face.builtinKey
        values.push(
          EN['command.label.' + key],
          ZH['command.label.' + key],
          EN['command.desc.' + key],
          ZH['command.desc.' + key],
          BUILTIN_COMMANDS[key].en,
          BUILTIN_COMMANDS[key].zh,
        )
      }
      return values.filter(value => typeof value === 'string' && value !== '').join(' ').toLowerCase()
    }

    function localizedText(value) {
      if (typeof value === 'string') return value
      if (value === null || typeof value !== 'object') return ''
      try {
        const resolve = runtime.ctx && runtime.ctx.locale && runtime.ctx.locale.resolveText
        if (typeof resolve === 'function') {
          const text = resolve.call(runtime.ctx.locale, value)
          if (typeof text === 'string' && text !== '') return text
        }
      } catch {
        // fall through to the local resolver
      }
      if (isChineseLocale() && typeof value.zh === 'string' && value.zh !== '') return value.zh
      if (typeof value.en === 'string' && value.en !== '') return value.en
      for (const key of Object.keys(value)) {
        if (typeof value[key] === 'string' && value[key] !== '') return value[key]
      }
      return ''
    }

    function displayPresetName(name) {
      if (typeof name !== 'string' || name === '') return ''
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/u.test(name)) return name
      return name
        .split('-')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ')
    }

    function permissionLabel(value, hostName) {
      const current = typeof value === 'string' ? value : ''
      if (current === 'custom') return translate('preset.custom')
      const builtin = BUILTIN_PRESETS[current]
      const name = typeof hostName === 'string' && hostName !== '' ? hostName : current
      if (builtin !== undefined) {
        if (name === current || name === builtin.name) return translate(builtin.key)
        return displayPresetName(name)
      }
      return displayPresetName(name)
    }

    function permissionDescription(option) {
      if (!option || typeof option !== 'object') return ''
      if (option.value === 'auto' && (typeof option.description !== 'string' || option.description === '')) {
        return translate('preset.autoDescription')
      }
      return typeof option.description === 'string' ? option.description : ''
    }

    function permissionCurrentLabel(currentValue) {
      const value = typeof currentValue === 'string' ? currentValue : ''
      if (value === '') return ''
      const option = runtime.permissionCatalog.get().items.find(item => item.value === value)
      return permissionLabel(value, option ? option.name : value)
    }

    function permissionPresetLabel(value) {
      const preset = typeof value === 'string' ? value : ''
      if (preset === '') return ''
      const option = runtime.permissionCatalog.get().items.find(item => item.value === preset)
      return permissionLabel(preset, option ? option.name : preset)
    }

    function modeName(value, hostName) {
      const id = typeof value === 'string' ? value : ''
      if (id === '') return ''
      if (typeof hostName === 'string' && hostName !== '') return hostName
      const builtin = BUILTIN_MODES[id]
      if (builtin !== undefined) return translate(builtin.nameKey)
      return displayPresetName(id)
    }

    function modeOptionName(option) {
      if (option === null || typeof option !== 'object') return ''
      return modeName(option.id, option.name)
    }

    function modeDescription(option) {
      if (option === null || typeof option !== 'object') return ''
      if (typeof option.description === 'string' && option.description !== '') return option.description
      const builtin = BUILTIN_MODES[option.id]
      if (builtin !== undefined && (option.name === undefined || option.name === null || option.name === '')) {
        return translate(builtin.descriptionKey)
      }
      return ''
    }

    function modeLabelForId(value) {
      const id = typeof value === 'string' ? value : ''
      if (id === '') return ''
      const option = runtime.modeCatalog.get().items.find(item => item.id === id)
      return option !== undefined ? modeOptionName(option) : modeName(id)
    }

    function codingToolsEnabled() {
      try {
        const ctx = runtime.ctx
        const forms = ctx && typeof ctx.get === 'function' ? ctx.get('configForms') : undefined
        if (!forms) return true
        const tools = forms.developerTools && forms.developerTools.enabled
        if (tools && typeof tools.getSnapshot === 'function') {
          const value = tools.getSnapshot()
          if (typeof value === 'boolean') return value
        }
        const form = typeof forms.get === 'function' ? forms.get('ui-settings') : undefined
        const snapshot = form && typeof form.getSnapshot === 'function' ? form.getSnapshot() : undefined
        const enabled = snapshot && snapshot.value && typeof snapshot.value.enabled === 'boolean'
          ? snapshot.value.enabled
          : undefined
        return enabled !== false
      } catch {
        return true
      }
    }

    function modeOffered(option) {
      if (option === null || typeof option !== 'object') return false
      if (option.id !== 'ptc' && option.id !== 'minimal') return true
      if (typeof option.name === 'string' && option.name !== '') return true
      return codingToolsEnabled()
    }

    function escapeMentionLabel(label) {
      return String(label).replace(/[\\\]]/gu, match => '\\' + match)
    }

    function pluginMentionText(plugin) {
      let packageName = ''
      let label = ''
      if (typeof plugin === 'string') {
        packageName = plugin
        label = plugin
      } else if (plugin && typeof plugin === 'object') {
        packageName = typeof plugin.id === 'string' ? plugin.id : ''
        label = typeof plugin.title === 'string' && plugin.title.trim() !== '' ? plugin.title.trim() : packageName
      }
      if (!PLUGIN_PACKAGE.test(packageName)) return ''
      return '@[' + escapeMentionLabel(label) + '](dsh-plugin:' + packageName + ')'
    }

    function appendMentionText(current, mention) {
      if (mention === '') return typeof current === 'string' ? current : ''
      if (typeof current !== 'string' || current === '') return mention
      return /\s$/u.test(current) ? current + mention : current + ' ' + mention
    }

    function pluginById(id) {
      if (typeof id !== 'string' || id === '') return undefined
      return runtime.plugins.get().items.find(plugin => plugin.id === id)
    }

    function pluginDisplayTitle(id, fallback) {
      const plugin = pluginById(id)
      if (plugin !== undefined && plugin.title !== '') return plugin.title
      return typeof fallback === 'string' && fallback !== '' ? fallback : id
    }

    const reportedDiagnostics = new Set()
    function reportDiag(event, data) {
      try {
        const payload = { event, ...(data || {}) }
        const text = JSON.stringify(payload)
        if (reportedDiagnostics.has(event + ':' + text)) return
        if (reportedDiagnostics.size > 200) reportedDiagnostics.clear()
        reportedDiagnostics.add(event + ':' + text)
        fetch('/dsh-wheel-menu/diag', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: text,
          cache: 'no-store',
          credentials: 'same-origin',
        }).catch(() => {})
      } catch {
        // Diagnostics are best effort.
      }
    }

    /* ------------------------------------------------------------------ */
    /* UI metadata                                                        */
    /* ------------------------------------------------------------------ */

    function panelById(id) {
      return runtime.panels.get().items.find(panel => panel.id === id)
    }

    function shortcutService() {
      try {
        const service = typeof runtime.ctx?.get === 'function' ? runtime.ctx.get('shortcuts') : undefined
        return service || runtime.shortcuts || null
      } catch {
        return runtime.shortcuts || null
      }
    }

    function shortcutEntryById(id) {
      if (typeof id !== 'string' || id === '') return undefined
      try {
        return runtime.shortcutCatalog.get().find(entry => entry && entry.id === id)
      } catch {
        return undefined
      }
    }

    function shortcutKeyText(entry) {
      if (!entry) return ''
      if (Array.isArray(entry.keys) && entry.keys.length > 0) {
        try {
          // DSH 0.3 represents a two-key chord as adjacent key tokens. Its
          // Windows labels insert "+" as a token between modifiers and keys;
          // spacing every token first also keeps the two ordinary keys apart.
          const text = entry.keys.join(' ')
          return text.replace(/\s+\+\s+/gu, '+')
        } catch {
          // Fall back to ARIA below.
        }
      }
      return typeof entry.aria === 'string' ? entry.aria : ''
    }

    function shortcutSearchText(entry) {
      if (!entry) return ''
      const values = [entry.label, entry.id, entry.group, shortcutKeyText(entry)]
      if (Array.isArray(entry.aliases)) values.push(...entry.aliases)
      return values.filter(value => typeof value === 'string' && value !== '').join(' ').toLowerCase()
    }

    function shortcutContext() {
      const active = typeof document === 'undefined' ? null : document.activeElement
      const element = active instanceof Element ? active : null
      const region = element && element.closest('.xterm')
        ? 'terminal'
        : element && element.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]')
          ? 'editable'
          : 'page'
      let modal = null
      try {
        const layers = document.querySelectorAll(MODAL_SELECTOR)
        const top = layers[layers.length - 1]
        if (top instanceof HTMLElement) modal = top.dataset.shortcutModal ?? 'other'
      } catch {
        // A missing modal is the normal wheel case.
      }
      return { target: element, region, modal }
    }

    function dispatchShortcutBinding(binding) {
      if (!binding || typeof binding.code !== 'string' || binding.code === '') return false
      const modifiers = Array.isArray(binding.modifiers) ? binding.modifiers : []
      const key = binding.code.startsWith('Key')
        ? binding.code.slice(3).toLowerCase()
        : binding.code.startsWith('Digit')
          ? binding.code.slice(5)
          : binding.code
      const event = new KeyboardEvent('keydown', {
        key,
        code: binding.code,
        ctrlKey: modifiers.includes('control'),
        altKey: modifiers.includes('alt'),
        shiftKey: modifiers.includes('shift'),
        metaKey: modifiers.includes('meta'),
        bubbles: true,
        cancelable: true,
        composed: true,
      })
      window.dispatchEvent(event)
      return true
    }

    function codeForKey(key) {
      if (typeof key !== 'string' || key === '') return ''
      if (/^[a-z]$/iu.test(key)) return 'Key' + key.toUpperCase()
      if (/^[0-9]$/u.test(key)) return 'Digit' + key
      if (key === ' ') return 'Space'
      return key
    }

    function matchShortcutEntry(keys) {
      const shortcut = normalizeShortcut(keys)
      if (shortcut === null) return undefined
      const code = shortcut.code || codeForKey(shortcut.key)
      let entries = []
      try {
        entries = runtime.shortcutCatalog.get()
      } catch {
        return undefined
      }
      return entries.find(entry => {
        const binding = entry && entry.binding
        if (!binding || binding.secondCode !== undefined || binding.code !== code) return false
        if (entry.issue !== null && entry.issue !== undefined) return false
        if (Array.isArray(entry.conflicts) && entry.conflicts.length > 0) return false
        const modifiers = Array.isArray(binding.modifiers) ? binding.modifiers : []
        return (
          modifiers.includes('control') === shortcut.ctrl &&
          modifiers.includes('alt') === shortcut.alt &&
          modifiers.includes('shift') === shortcut.shift &&
          modifiers.includes('meta') === shortcut.meta
        )
      })
    }

    function invokeRegisteredShortcut(id, name) {
      // The live catalog is the only proof that the command still exists.
      // Invoking a stale id is a silent no-op, so do not report success for it.
      if (shortcutEntryById(id) === undefined) return false
      // DSH exposes no public "run by id" call; `registry` is the shortcut
      // service's own dispatcher. The catalog check above keeps a stale id from
      // reporting success, and the caller falls back to the binding when this
      // private field is unavailable.
      const service = shortcutService()
      const registry = service && service.registry
      if (!registry || typeof registry.invoke !== 'function') return false
      registry.invoke(id, shortcutContext())
      showToast('success', translate('toast.shortcutRan', { name }), 2600)
      return true
    }

    function cellTitle(cell) {
      if (isEmptyCell(cell)) return translate('wheel.emptyTitle')
      const configured = cell && typeof cell.label === 'string' ? cell.label.trim() : ''
      if (configured !== '') return configured
      if (cell.type === 'command') {
        const face = commandFaceForCell(cell)
        const args = typeof cell.args === 'string' ? cell.args.trim() : ''
        return '/' + face.token + (args !== '' ? ' ' + args : '')
      }
      if (cell.type === 'panel') {
        const panel = panelById(cell.id)
        return panel ? panel.label : cell.id
      }
      if (cell.type === 'pluginRef') return pluginDisplayTitle(cell.id, cell.id)
      if (cell.type === 'permission') return permissionPresetLabel(cell.id) || cell.id
      if (cell.type === 'mode') return modeLabelForId(cell.id) || cell.id
      if (cell.type === 'windowMinimize') return translate('settings.typeWindowMinimize')
      if (cell.type === 'windowMaximize') return translate('settings.typeWindowMaximize')
      if (cell.type === 'shortcut') return formatShortcut(cell.keys)
      if (cell.type === 'dshShortcut') {
        const entry = shortcutEntryById(cell.id)
        return entry && typeof entry.label === 'string' && entry.label !== '' ? entry.label : cell.id
      }
      if (cell.type === 'custom') {
        const text = customCellText(cell)
        if (text === '') return translate('wheel.emptyTitle')
        return text.length > 12 ? text.slice(0, 11) + '…' : text
      }
      return translate('wheel.emptyTitle')
    }

    function cellKind(cell) {
      if (isEmptyCell(cell)) return ''
      if (cell.type === 'command') return translate('wheel.commandKind')
      if (cell.type === 'panel') return translate('wheel.panelKind')
      if (cell.type === 'pluginRef') return translate('wheel.pluginRefKind')
      if (cell.type === 'permission') return translate('wheel.permissionKind')
      if (cell.type === 'mode') return translate('wheel.modeKind')
      if (WINDOW_TYPES.has(cell.type)) return translate('wheel.windowKind')
      if (cell.type === 'shortcut') return translate('wheel.shortcutKind')
      if (cell.type === 'dshShortcut') return translate('wheel.shortcutKind')
      if (cell.type === 'custom') return translate('wheel.customKind')
      return ''
    }

    function cellShortLabel(cell) {
      if (isEmptyCell(cell)) return ''
      const configured = cell && typeof cell.label === 'string' ? cell.label.trim() : ''
      if (configured !== '') return configured
      if (cell.type === 'command') return '/' + commandFaceForCell(cell).token
      if (cell.type === 'panel') {
        const panel = panelById(cell.id)
        return panel ? panel.label : cell.id
      }
      if (cell.type === 'pluginRef') return pluginDisplayTitle(cell.id, cell.id)
      if (cell.type === 'permission') return permissionPresetLabel(cell.id) || cell.id
      if (cell.type === 'mode') return modeLabelForId(cell.id) || cell.id
      if (cell.type === 'windowMinimize') return translate('settings.typeWindowMinimize')
      if (cell.type === 'windowMaximize') return translate('settings.typeWindowMaximize')
      if (cell.type === 'shortcut') return formatShortcut(cell.keys)
      if (cell.type === 'dshShortcut') {
        const entry = shortcutEntryById(cell.id)
        return entry && typeof entry.label === 'string' && entry.label !== '' ? entry.label : cell.id
      }
      if (cell.type === 'custom') return customCellText(cell)
      return ''
    }

    /*
     * The configuration dialog groups the stored types into action cards:
     * DSH commands, plugin mentions, and custom commands share "quickCommand";
     * permission and mode switches share "quickSwitch"; both shortcut types
     * share "shortcut"; and both window actions share "window".
     */
    function cellCategory(type) {
      if (type === 'shortcut' || type === 'dshShortcut') return 'shortcut'
      if (WINDOW_TYPES.has(type)) return 'window'
      if (type === 'command' || type === 'pluginRef' || type === 'custom') return 'quickCommand'
      if (type === 'permission' || type === 'mode') return 'quickSwitch'
      if (type === 'panel') return 'panel'
      return 'empty'
    }

    function labelGlyphWidth(character, fontSize) {
      const code = character.codePointAt(0)
      return code >= 0x2e80 ? fontSize : fontSize * 0.56
    }

    function fitLabelLine(text, maxWidth, fontSize) {
      const characters = Array.from(text)
      let width = 0
      let index = 0
      while (index < characters.length) {
        const next = width + labelGlyphWidth(characters[index], fontSize)
        if (index > 0 && next > maxWidth) break
        width = next
        index += 1
      }
      if (index >= characters.length) return text
      return (index > 1 ? characters.slice(0, index - 1).join('') : characters[0] || '') + '…'
    }

    /*
     * A cell gets at most two lines. Splitting at the point that balances the
     * two halves reads better than filling the first line greedily, which is
     * what left orphans such as "…工作" / "台" on Chinese labels.
     */
    function splitLabel(label, maxWidth, fontSize) {
      const clean = String(label || '').replace(/\s+/gu, ' ').trim()
      if (clean === '') return []
      const characters = Array.from(clean)
      const widths = characters.map(character => labelGlyphWidth(character, fontSize))
      const total = widths.reduce((sum, width) => sum + width, 0)
      if (total <= maxWidth) return [clean]
      let breakAt = 1
      let best = Infinity
      let head = 0
      for (let index = 1; index < characters.length; index += 1) {
        head += widths[index - 1]
        const tail = total - head
        const short = Math.min(head, tail)
        const boundary =
          characters[index - 1] === ' ' ||
          characters[index] === ' ' ||
          '/·、，。:;'.includes(characters[index - 1]) ||
          '/·、，。:;'.includes(characters[index])
        // Never break inside a Latin word just to balance the two lines, and
        // treat a stump (a line under a third of the label) as a last resort.
        const insideWord = /[A-Za-z0-9]/.test(characters[index - 1]) && /[A-Za-z0-9]/.test(characters[index])
        const stump = short < total * 0.28
        const score = Math.max(head, tail) * (insideWord ? 1.6 : stump ? 1.5 : boundary ? 0.78 : 1)
        if (score < best) {
          best = score
          breakAt = index
        }
      }
      const first = characters.slice(0, breakAt).join('').trim()
      const second = characters.slice(breakAt).join('').trim()
      if (first === '' || second === '') return [fitLabelLine(clean, maxWidth, fontSize)]
      return [fitLabelLine(first, maxWidth, fontSize), fitLabelLine(second, maxWidth, fontSize)]
    }

    /* ------------------------------------------------------------------ */
    /* Persistence                                                        */
    /* ------------------------------------------------------------------ */

    async function loadConfig() {
      let raw = null
      let hostReachable = false
      let error = null
      for (let attempt = 0; attempt < 2 && !hostReachable; attempt += 1) {
        try {
          const response = await fetch(API, { cache: 'no-store', credentials: 'same-origin' })
          const body = await response.json().catch(() => null)
          if (!response.ok || !body || body.ok !== true) {
            throw new Error(body && body.error ? body.error : 'HTTP ' + response.status)
          }
          hostReachable = true
          error = null
          raw = body.data
        } catch (failure) {
          error = textError(failure)
          if (attempt === 0) {
            await new Promise(resolve => setTimeout(resolve, 500))
            if (runtime.disposed) return
          }
        }
      }
      if (!hostReachable) {
        try {
          raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
        } catch {
          raw = null
        }
      }
      if (runtime.disposed) return
      runtime.configLoaded = true
      runtime.config.set(raw === null ? defaultConfig() : normalizeConfig(raw))
      runtime.source.set({ status: hostReachable ? 'host' : 'local', error })
      reportDiag('config', { host: hostReachable, error, loaded: raw !== null })
      refreshPanels()
      maybeSeedPanels()
      maybeSeedCommands()
    }

    function queueSave() {
      if (!runtime.configLoaded || runtime.disposed) return
      runtime.saveRetryDone = false
      if (runtime.saveTimer !== null) clearTimeout(runtime.saveTimer)
      runtime.saveTimer = setTimeout(() => {
        runtime.saveTimer = null
        void flushSave()
      }, 380)
    }

    async function flushSave() {
      if (!runtime.configLoaded || runtime.disposed) return
      if (runtime.saving) {
        // One POST at a time: a newer edit waits for the in-flight save and then
        // runs once, so an older response can never overwrite a newer layout.
        runtime.saveAgain = true
        return
      }
      runtime.saving = true
      try {
        const config = runtime.config.get()
        const serialized = JSON.stringify(config)
        runtime.save.set({ status: 'saving', error: null })
        try {
          const response = await fetch(API, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: serialized,
            cache: 'no-store',
            credentials: 'same-origin',
          })
          const body = await response.json().catch(() => null)
          if (!response.ok || !body || body.ok !== true) {
            throw new Error(body && body.error ? body.error : 'HTTP ' + response.status)
          }
          runtime.save.set({ status: 'saved', error: null, at: Date.now() })
          runtime.saveRetryDone = false
          try {
            localStorage.setItem(STORAGE_KEY, serialized)
          } catch {
            // The Host copy is authoritative; browser storage is only a fallback.
          }
          runtime.source.set({ status: 'host', error: null })
        } catch (failure) {
          try {
            localStorage.setItem(STORAGE_KEY, serialized)
          } catch {
            // Nothing more can be done locally.
          }
          runtime.save.set({ status: 'local', error: textError(failure) })
          runtime.source.set({ status: 'local', error: textError(failure) })
          if (!runtime.saveRetryDone && !runtime.disposed) {
            runtime.saveRetryDone = true
            if (runtime.saveRetryTimer !== null) clearTimeout(runtime.saveRetryTimer)
            runtime.saveRetryTimer = setTimeout(() => {
              runtime.saveRetryTimer = null
              void flushSave()
            }, 1500)
          }
        }
        if (!runtime.disposed && JSON.stringify(runtime.config.get()) !== serialized) runtime.saveAgain = true
      } finally {
        runtime.saving = false
        if (runtime.saveAgain && !runtime.disposed) {
          runtime.saveAgain = false
          queueSave()
        }
      }
    }

    function updateConfig(updater) {
      if (!runtime.ctx) return
      const current = runtime.config.get()
      const next = normalizeConfig(typeof updater === 'function' ? updater(current) : updater)
      runtime.config.set(next)
      queueSave()
    }

    function maybeSeedPanels() {
      if (!runtime.configLoaded || runtime.disposed) return
      const panels = runtime.panels.get()
      if (panels.status !== 'ready' || panels.items.length === 0) return
      const config = runtime.config.get()
      if (config.seededPanels) return
      const cells = config.cells.slice()
      const allEmpty = cells.every(cell => cell.type === 'empty')
      if (!allEmpty) {
        updateConfig({ ...config, cells, seededPanels: true })
        return
      }
      let index = INNER_COUNT
      for (const panel of panels.items) {
        if (index >= CELL_COUNT) break
        cells[index] = { type: 'panel', id: panel.id, args: '' }
        index += 1
      }
      updateConfig({ ...config, cells, seededPanels: true })
      reportDiag('seed', { panels: index - INNER_COUNT })
    }

    function maybeSeedCommands() {
      if (!runtime.configLoaded || runtime.disposed) return
      const state = runtime.commands.get()
      if (state.status !== 'ready' || state.sessionId !== runtime.sessionId) return
      const config = runtime.config.get()
      if (config.seededCommands) return
      const cells = config.cells.slice()
      const innerEmpty = cells.slice(0, INNER_COUNT).every(cell => cell.type === 'empty')
      if (innerEmpty) {
        const choices = state.items.filter(command => command.name && !command.input)
        choices.slice(0, INNER_COUNT).forEach((command, index) => {
          cells[index] = { type: 'command', id: command.name, args: '' }
        })
      }
      updateConfig({ ...config, cells, seededCommands: true })
      reportDiag('seed', { commands: cells.slice(0, INNER_COUNT).filter(cell => cell.type === 'command').length })
    }

    /* ------------------------------------------------------------------ */
    /* Live catalogs                                                      */
    /* ------------------------------------------------------------------ */

    function resolveSlotLabel(label, fallback) {
      if (typeof label === 'function') {
        try {
          const resolved = label()
          if (typeof resolved === 'string' && resolved.trim() !== '') return resolved.trim()
        } catch {
          // fall through
        }
      }
      if (typeof label === 'string' && label.trim() !== '') return label.trim()
      return fallback
    }

    function refreshPanels() {
      const ctx = runtime.ctx
      if (!ctx) return
      const slots = ctx.get('slots')
      if (!slots) {
        runtime.panels.set({ status: 'unsupported', items: [], error: null })
        return
      }
      const read = key => {
        try {
          // `entries` is the reader DSH's own layout code uses; `entriesOfSlot`
          // stays only as a fallback for older clients that lack it.
          if (typeof slots.entries === 'function') return slots.entries(key) || []
          if (typeof slots.entriesOfSlot === 'function') return slots.entriesOfSlot(key) || []
        } catch {
          return []
        }
        return []
      }
      try {
        const sidebar = read('sidebar.panellist')
        const main = read('main')
        const optionsOf = entry => (entry && entry.options ? entry.options : entry) || {}
        const mainKeys = new Set(main.map(entry => {
          const options = optionsOf(entry)
          return options.key || options.id
        }).filter(Boolean))
        // DSH's own sidebar pages (Plugins, Schedules) come from the application
        // bundle, so their registrant is the app's internal fiber name; that name
        // is build-dependent. Read it from the reserved Conversation panel, which
        // is always shipped, instead of hardcoding the previous build's label.
        const conversationEntry = main.find(entry => {
          const options = optionsOf(entry)
          return (options.key || options.id) === 'conversation'
        })
        const shippedRegistrant = conversationEntry && typeof conversationEntry.registrant === 'string'
          ? conversationEntry.registrant
          : ''
        const items = []
        const seen = new Set()
        for (const entry of sidebar) {
          const options = optionsOf(entry)
          const id = typeof options.id === 'string' ? options.id : ''
          if (id === '' || seen.has(id)) continue
          if (mainKeys.size > 0 && !mainKeys.has(id)) continue
          const registrant = typeof entry.registrant === 'string'
            ? entry.registrant
            : typeof options.registrant === 'string' ? options.registrant : ''
          if (registrant === '' || registrant === 'WC' || (shippedRegistrant !== '' && registrant === shippedRegistrant)) continue
          items.push({
            id,
            label: resolveSlotLabel(options.label, id),
            order: numberOr(options.order, 0),
            registrant,
          })
          seen.add(id)
        }
        items.sort((left, right) => left.order - right.order || left.label.localeCompare(right.label))
        runtime.panels.set({ status: 'ready', items, error: null })
        reportDiag('panels', { status: 'ready', count: items.length, ids: items.map(item => item.id) })
        maybeSeedPanels()
      } catch (failure) {
        runtime.panels.set({ status: 'error', items: [], error: textError(failure) })
        reportDiag('panels', { status: 'error', error: textError(failure) })
      }
    }

    async function ensureCommands(sessionId, force = false) {
      const ctx = runtime.ctx
      if (!ctx) return
      if (!sessionId) {
        runtime.commands.set({ status: 'idle', sessionId: null, items: [], error: null })
        return
      }
      const state = runtime.commands.get()
      if (!force && state.sessionId === sessionId && (state.status === 'ready' || state.status === 'loading')) return
      if (runtime.commandsInFlight === sessionId) return
      runtime.commandsInFlight = sessionId
      runtime.commands.set({ status: 'loading', sessionId, items: [], error: null })
      reportDiag('commands', { phase: 'start' })
      try {
        const remote = ctx.get('remote')
        if (!remote || !remote.commands || typeof remote.commands.list !== 'function') {
          throw new Error(translate('toast.remoteUnavailable'))
        }
        const result = await remote.commands.list(sessionId)
        if (runtime.disposed) return
        if (!result || result.ok !== true) {
          throw new Error(result && result.error ? result.error.message : 'commands.list failed')
        }
        if (runtime.sessionId !== sessionId) return
        const items = (Array.isArray(result.value) ? result.value : [])
          .filter(command => command && typeof command.name === 'string' && command.name !== '')
          .map(command => ({
            name: command.name,
            definitionId: typeof command.definitionId === 'string' ? command.definitionId : '',
            description: typeof command.description === 'string' ? command.description : '',
            input: command.input
              ? {
                  hint: typeof command.input.hint === 'string' ? command.input.hint : '',
                  attachments: command.input.attachments === true,
                }
              : null,
          }))
          .sort((left, right) => left.name.localeCompare(right.name))
        runtime.commands.set({ status: 'ready', sessionId, items, error: null })
        reportDiag('commands', { phase: 'ready', count: items.length, names: items.map(item => item.name) })
        maybeSeedCommands()
      } catch (failure) {
        if (runtime.disposed) return
        if (runtime.sessionId !== sessionId) return
        runtime.commands.set({ status: 'error', sessionId, items: [], error: textError(failure) })
        reportDiag('commands', { phase: 'error', error: textError(failure) })
      } finally {
        if (runtime.commandsInFlight === sessionId) runtime.commandsInFlight = null
      }
    }

    function remoteService() {
      try {
        return runtime.ctx ? runtime.ctx.get('remote') : undefined
      } catch {
        return undefined
      }
    }

    async function ensurePermissionCatalog(force) {
      if (!runtime.ctx) return
      const state = runtime.permissionCatalog.get()
      if (!force && (state.status === 'loading' || state.status === 'ready' || state.status === 'unsupported')) return
      if (runtime.permissionsInFlight) return
      runtime.permissionsInFlight = true
      runtime.permissionCatalog.set({ ...state, status: 'loading', error: null })
      try {
        const remote = remoteService()
        const service = remote && remote.permissionPresets
        if (!service || typeof service.catalog !== 'function') {
          runtime.permissionCatalog.set({ status: 'unsupported', items: [], defaultPreset: null, error: null })
          reportDiag('permission-catalog', { status: 'unsupported' })
          return
        }
        const result = await service.catalog()
        if (runtime.disposed) return
        if (!result || result.ok !== true) {
          throw new Error(result && result.error ? result.error.message : 'permissionPresets.catalog failed')
        }
        const value = result.value || {}
        const items = (Array.isArray(value.options) ? value.options : [])
          .filter(option => option && typeof option.value === 'string' && option.value !== '')
          .map(option => ({
            value: option.value,
            name: typeof option.name === 'string' ? option.name : option.value,
            description: typeof option.description === 'string' ? option.description : '',
          }))
        runtime.permissionCatalog.set({
          status: 'ready',
          items,
          defaultPreset: typeof value.defaultPreset === 'string' ? value.defaultPreset : null,
          error: null,
        })
        reportDiag('permission-catalog', { status: 'ready', count: items.length, values: items.map(item => item.value) })
      } catch (failure) {
        if (runtime.disposed) return
        runtime.permissionCatalog.set({ status: 'error', items: state.items, defaultPreset: state.defaultPreset, error: textError(failure) })
        reportDiag('permission-catalog', { status: 'error', error: textError(failure) })
      } finally {
        runtime.permissionsInFlight = null
      }
    }

    async function ensureModeCatalog(force) {
      if (!runtime.ctx) return
      const state = runtime.modeCatalog.get()
      if (!force && (state.status === 'loading' || state.status === 'ready' || state.status === 'unsupported')) return
      if (runtime.modesInFlight) return
      runtime.modesInFlight = true
      runtime.modeCatalog.set({ ...state, status: 'loading', error: null })
      try {
        const remote = remoteService()
        const service = remote && remote.agentPresets
        if (!service || typeof service.list !== 'function') {
          runtime.modeCatalog.set({ status: 'unsupported', items: [], error: null })
          reportDiag('mode-catalog', { status: 'unsupported' })
          return
        }
        const result = await service.list()
        if (runtime.disposed) return
        if (!result || result.ok !== true) {
          const code = result && result.error ? result.error.code : ''
          if (code === 'gateway/invocation-unavailable') {
            runtime.modeCatalog.set({ status: 'unsupported', items: [], error: null })
            reportDiag('mode-catalog', { status: 'unsupported' })
            return
          }
          throw new Error(result && result.error ? result.error.message : 'agentPresets.list failed')
        }
        const value = result.value || {}
        const presets = Array.isArray(value.presets) ? value.presets : []
        const items = presets
          .filter(preset => preset && typeof preset.id === 'string' && preset.id !== ''
            && (preset.broken === undefined || preset.broken === null))
          .map(preset => ({
            id: preset.id,
            ...(typeof preset.name === 'string' && preset.name !== '' ? { name: preset.name } : {}),
            ...(typeof preset.description === 'string' && preset.description !== ''
              ? { description: preset.description }
              : {}),
            isDefault: preset.isDefault === true,
          }))
        runtime.modeCatalog.set({ status: 'ready', items, error: null })
        reportDiag('mode-catalog', { status: 'ready', count: items.length, ids: items.map(item => item.id) })
      } catch (failure) {
        if (runtime.disposed) return
        runtime.modeCatalog.set({ status: 'error', items: state.items, error: textError(failure) })
        reportDiag('mode-catalog', { status: 'error', error: textError(failure) })
      } finally {
        runtime.modesInFlight = null
      }
    }

    async function ensurePlugins(force) {
      if (!runtime.ctx) return
      const state = runtime.plugins.get()
      if (!force && (state.status === 'loading' || state.status === 'ready' || state.status === 'unsupported')) return
      if (runtime.pluginsInFlight) return
      runtime.pluginsInFlight = true
      runtime.plugins.set({ ...state, status: 'loading', error: null })
      try {
        const remote = remoteService()
        const manager = remote && remote.pluginManager
        if (!manager || typeof manager.listBundles !== 'function') {
          runtime.plugins.set({ status: 'unsupported', items: [], error: null })
          reportDiag('plugins', { status: 'unsupported' })
          return
        }
        const result = await manager.listBundles({})
        if (runtime.disposed) return
        if (!result || result.ok !== true) {
          throw new Error(result && result.error ? result.error.message : 'pluginManager.listBundles failed')
        }
        const items = (Array.isArray(result.value) ? result.value : [])
          .filter(bundle => bundle && bundle.installed === true && typeof bundle.name === 'string' && PLUGIN_PACKAGE.test(bundle.name))
          .map(bundle => ({
            id: bundle.name,
            title: localizedText(bundle.meta && bundle.meta.title) || bundle.name,
            description: localizedText(bundle.meta && bundle.meta.description),
          }))
          .sort((left, right) => left.title.localeCompare(right.title))
        runtime.plugins.set({ status: 'ready', items, error: null })
        reportDiag('plugins', { status: 'ready', count: items.length, ids: items.map(item => item.id) })
      } catch (failure) {
        if (runtime.disposed) return
        runtime.plugins.set({ status: 'error', items: state.items, error: textError(failure) })
        reportDiag('plugins', { status: 'error', error: textError(failure) })
      } finally {
        runtime.pluginsInFlight = null
      }
    }

    function stopPermissionWatch() {
      if (runtime.permissionWatch === null) return
      try {
        runtime.permissionWatch()
      } catch {
        // The session binding may already be gone.
      }
      runtime.permissionWatch = null
    }

    function watchPermission(sessionId) {
      stopPermissionWatch()
      runtime.permissionCurrent.set(null)
      if (!runtime.ctx || typeof sessionId !== 'string' || sessionId === '') return
      try {
        const sessions = runtime.ctx.get('sessions')
        const binding = sessions && typeof sessions.binding === 'function' ? sessions.binding(sessionId) : undefined
        const face = binding && binding.session && binding.session.projections
          ? binding.session.projections.faceOf('permissions')
          : undefined
        if (!face || typeof face.getSnapshot !== 'function') return
        const update = () => {
          try {
            const value = face.getSnapshot()
            runtime.permissionCurrent.set(value && typeof value.currentValue === 'string' ? value.currentValue : null)
          } catch {
            runtime.permissionCurrent.set(null)
          }
        }
        update()
        if (typeof face.subscribe === 'function') runtime.permissionWatch = face.subscribe(update)
      } catch (failure) {
        reportDiag('permission-current', { phase: 'error', error: textError(failure) })
      }
    }

    function stopModeWatch() {
      if (runtime.modeWatch === null) return
      try {
        runtime.modeWatch()
      } catch {
        // The session binding may already be gone.
      }
      runtime.modeWatch = null
    }

    async function ensureComposedMode(sessionId) {
      if (runtime.modeComposedInFlight === sessionId) return
      const remote = remoteService()
      const service = remote && remote.agentPresets
      if (!service || typeof service.composed !== 'function') return
      runtime.modeComposedInFlight = sessionId
      try {
        const result = await service.composed(sessionId)
        if (runtime.disposed || runtime.sessionId !== sessionId) return
        if (!result || result.ok !== true) return
        const value = typeof result.value === 'string' && result.value !== '' ? result.value : null
        runtime.modeComposed = { sessionId, value }
        const current = runtime.modeCurrent.get()
        if (current.value === null && value !== null) runtime.modeCurrent.set({ ...current, value })
      } catch {
        // A read failure leaves the current mode unknown; the projection subscription retries.
      } finally {
        if (runtime.modeComposedInFlight === sessionId) runtime.modeComposedInFlight = null
      }
    }

    function watchMode(sessionId) {
      stopModeWatch()
      runtime.modeComposed = null
      runtime.modeCurrent.set({ value: null, selectable: null })
      if (!runtime.ctx || typeof sessionId !== 'string' || sessionId === '') return
      try {
        const sessions = runtime.ctx.get('sessions')
        const binding = sessions && typeof sessions.binding === 'function' ? sessions.binding(sessionId) : undefined
        const projections = binding && binding.session ? binding.session.projections : undefined
        const face = projections && typeof projections.faceOf === 'function'
          ? projections.faceOf('agentPreset')
          : undefined
        if (!face || typeof face.getSnapshot !== 'function') return
        const selectableFace = typeof projections.faceOf === 'function'
          ? projections.faceOf('agentPresetSelectable')
          : undefined
        const update = () => {
          try {
            const raw = face.getSnapshot()
            const rawSelectable = selectableFace && typeof selectableFace.getSnapshot === 'function'
              ? selectableFace.getSnapshot()
              : undefined
            const recorded = typeof raw === 'string' && raw !== '' ? raw : null
            const selectable = typeof rawSelectable === 'boolean' ? rawSelectable : null
            const composed = runtime.modeComposed && runtime.modeComposed.sessionId === sessionId
              ? runtime.modeComposed.value
              : null
            const shown = recorded !== null ? recorded : composed
            const previous = runtime.modeCurrent.get()
            if (previous.value !== shown || previous.selectable !== selectable) {
              runtime.modeCurrent.set({ value: shown, selectable })
            }
            if (recorded === null) void ensureComposedMode(sessionId)
          } catch {
            runtime.modeCurrent.set({ value: null, selectable: null })
          }
        }
        const stops = []
        update()
        if (typeof face.subscribe === 'function') stops.push(face.subscribe(update))
        if (selectableFace && typeof selectableFace.subscribe === 'function') {
          stops.push(selectableFace.subscribe(update))
        }
        runtime.modeWatch = () => {
          for (const stop of stops) {
            try {
              stop()
            } catch {
              // ignore
            }
          }
        }
      } catch (failure) {
        reportDiag('mode-current', { phase: 'error', error: textError(failure) })
      }
    }

    function setSession(sessionId) {
      const next = typeof sessionId === 'string' && sessionId !== '' ? sessionId : null
      if (runtime.sessionId === next) return
      runtime.sessionId = next
      watchPermission(next)
      watchMode(next)
      if (next === null) {
        runtime.commands.set({ status: 'idle', sessionId: null, items: [], error: null })
      } else {
        void ensureCommands(next)
      }
    }

    /* ------------------------------------------------------------------ */
    /* Actions                                                            */
    /* ------------------------------------------------------------------ */

    function showToast(tone, text, duration) {
      if (runtime.disposed) return
      if (runtime.toastTimer !== null) {
        clearTimeout(runtime.toastTimer)
        runtime.toastTimer = null
      }
      runtime.toast.set({ tone, text, id: Date.now() + Math.random() })
      const delay = duration === undefined ? 2600 : duration
      if (delay > 0) {
        runtime.toastTimer = setTimeout(() => {
          runtime.toastTimer = null
          runtime.toast.set(null)
        }, delay)
      }
    }

    function fillComposerText(text, label, successText, appendMode) {
      const ctx = runtime.ctx
      if (!ctx || typeof text !== 'string' || text === '') return
      if (!runtime.sessionId) {
        showToast('error', translate('toast.noSession'))
        return
      }
      try {
        const layout = ctx.get('layout')
        const panel = layout && layout.panelInfo && typeof layout.panelInfo.getSnapshot === 'function'
          ? layout.panelInfo.getSnapshot()
          : undefined
        if (!panel || panel.activePanelId !== null) {
          showToast('error', translate('toast.commandNeedsConversation'), 4200)
          return
        }
      } catch {
        showToast('error', translate('toast.commandNeedsConversation'), 4200)
        return
      }
      try {
        const sessions = ctx.get('sessions')
        const actx = sessions && typeof sessions.scope === 'function' ? sessions.scope(runtime.sessionId) : undefined
        if (!actx) throw new Error(translate('toast.noSession'))
        const conversation = actx.get('conversation')
        const input = conversation && conversation.input && typeof conversation.input.for === 'function'
          ? conversation.input.for(actx)
          : undefined
        if (!input || typeof input.setDraft !== 'function') {
          throw new Error(translate('toast.composerUnavailable'))
        }
        const state = input.state && typeof input.state.getSnapshot === 'function' ? input.state.getSnapshot() : undefined
        // `claimed` covers a command chip in the composer as well; filling over
        // any non-plain phase would replace work the user already started.
        if (state && (state.phase === 'adjudicating' || state.phase === 'claimed'
          || state.phase === 'submitting' || state.phase === 'sending')) {
          showToast('error', translate('toast.composerBusy', { name: label }), 3600)
          return
        }
        const currentDraft = state && typeof state.draft === 'string' ? state.draft : ''
        const hasContent = currentDraft.trim() !== ''
        // A reference chip cannot survive a setDraft replacement, so a draft
        // that contains one keeps the old refusal instead of silently
        // flattening the chip into plain text.
        const hasReferences = state && Array.isArray(state.occurrences) && state.occurrences.length > 0
        if (hasContent && (appendMode !== true || hasReferences)) {
          showToast('error', translate('toast.composerNotEmpty', { name: label }), 4200)
          return
        }
        if (appendMode === true && hasContent) {
          // Keep the draft exactly as typed (including trailing newlines) and
          // only add a separator when the last character is not whitespace.
          const separator = /\s$/u.test(currentDraft) ? '' : ' '
          input.setDraft(currentDraft + separator + text)
        } else {
          input.setDraft(text)
        }
        if (typeof input.focus === 'function') input.focus()
        showToast('success', appendMode === true && hasContent ? translate('toast.customAppended') : successText, 3200)
      } catch (failure) {
        showToast('error', translate('toast.fillFailed', { name: label, error: textError(failure) }), 4200)
      }
    }

    function fillCommand(cell) {
      const face = commandFaceForCell(cell)
      const token = face.token || cell.id
      const args = typeof cell.args === 'string' ? cell.args.trim() : ''
      const text = '/' + token + (args !== '' ? ' ' + args : '')
      fillComposerText(text, '/' + token, translate('toast.commandFilled', { name: token }))
    }

    function fillCustom(cell) {
      if (typeof cell.text !== 'string' || cell.text.trim() === '') return
      fillComposerText(cell.text, translate('wheel.customKind'), translate('toast.customFilled'), true)
    }

    async function switchPermission(cell) {
      const ctx = runtime.ctx
      if (!ctx) return
      const preset = cell && typeof cell.id === 'string' ? cell.id : ''
      if (preset === '') return
      const sessionId = runtime.sessionId
      if (!sessionId) {
        showToast('error', translate('toast.noSession'), 3600)
        return
      }
      const name = permissionPresetLabel(preset) || preset
      if (runtime.permissionCurrent.get() === preset) {
        showToast('info', translate('toast.permissionAlready', { name }), 2600)
        return
      }
      try {
        const remote = remoteService()
        const service = remote && remote.permissionPresets
        if (service && typeof service.set === 'function') {
          const result = await service.set({ sessionId, preset })
          if (runtime.disposed) return
          if (!result || result.ok !== true) {
            throw new Error(result && result.error ? result.error.message : 'permissionPresets.set failed')
          }
          const currentValue = result.value && typeof result.value.currentValue === 'string'
            ? result.value.currentValue
            : preset
          if (runtime.sessionId === sessionId) runtime.permissionCurrent.set(currentValue)
          showToast('success', translate('toast.permissionSwitched', {
            name: permissionPresetLabel(currentValue) || name,
          }), 2800)
          return
        }
        const sessions = ctx.get('sessions')
        const binding = sessions && typeof sessions.binding === 'function' ? sessions.binding(sessionId) : undefined
        if (!binding || !binding.session || typeof binding.session.command !== 'function') {
          showToast('error', translate('toast.permissionUnavailable'), 3600)
          return
        }
        const result = await binding.session.command('/permission ' + preset)
        if (runtime.disposed) return
        if (!result || result.ok !== true || (result.value && result.value.matched === false)) {
          throw new Error(result && result.error ? result.error.message : 'the permission command was not matched')
        }
        if (runtime.sessionId === sessionId) runtime.permissionCurrent.set(preset)
        showToast('success', translate('toast.permissionSwitched', { name }), 2800)
      } catch (failure) {
        showToast('error', translate('toast.permissionFailed', { error: textError(failure) }), 4200)
      }
    }

    async function switchMode(cell) {
      if (!runtime.ctx) return
      const preset = cell && typeof cell.id === 'string' ? cell.id.trim() : ''
      if (preset === '') return
      const sessionId = runtime.sessionId
      if (!sessionId) {
        showToast('error', translate('toast.modeNeedSession'), 3600)
        return
      }
      const name = modeLabelForId(preset) || preset
      const current = runtime.modeCurrent.get()
      if (current && current.value === preset) {
        showToast('info', translate('toast.modeAlready', { name }), 2600)
        return
      }
      if (current && current.selectable === false) {
        showToast('error', translate('toast.modeLocked'), 4200)
        return
      }
      try {
        const remote = remoteService()
        const service = remote && remote.agentPresets
        if (!service || typeof service.select !== 'function') {
          showToast('error', translate('toast.modeUnavailable'), 3600)
          return
        }
        const result = await service.select(sessionId, preset)
        if (runtime.disposed) return
        if (!result || result.ok !== true) {
          const code = result && result.error ? result.error.code : ''
          if (code === 'agent-preset/locked') {
            if (runtime.sessionId === sessionId) {
              const previous = runtime.modeCurrent.get()
              runtime.modeCurrent.set({ value: previous.value, selectable: false })
            }
            showToast('error', translate('toast.modeLocked'), 4200)
            return
          }
          if (code === 'gateway/invocation-unavailable') {
            showToast('error', translate('toast.modeUnavailable'), 3600)
            return
          }
          const details = result && result.error ? result.error.details : undefined
          const reason = details && typeof details.reason === 'string'
            ? details.reason
            : result && result.error ? result.error.message : 'agentPresets.select failed'
          throw new Error(reason)
        }
        const committed = typeof result.value === 'string' && result.value !== '' ? result.value : preset
        if (runtime.sessionId === sessionId) {
          const previous = runtime.modeCurrent.get()
          runtime.modeCurrent.set({ value: committed, selectable: previous.selectable })
          // Commands are resolved through the Session's Agent preset, so a
          // mode change can change the command catalog of the same Session.
          void ensureCommands(sessionId, true)
        }
        showToast('success', translate('toast.modeSwitched', {
          name: modeLabelForId(committed) || name,
        }), 2800)
      } catch (failure) {
        showToast('error', translate('toast.modeFailed', { error: textError(failure) }), 4200)
      }
    }

    function insertPluginReference(cell) {
      if (!cell || cell.type !== 'pluginRef') return
      const id = typeof cell.id === 'string' ? cell.id : ''
      if (id === '') return
      const catalog = runtime.plugins.get()
      const plugin = pluginById(id)
      if (catalog.status === 'ready' && plugin === undefined) {
        showToast('error', translate('toast.pluginUnavailable'), 3600)
        return
      }
      const title = pluginDisplayTitle(id, id)
      const mention = pluginMentionText({ id, title })
      if (mention === '') {
        showToast('error', translate('toast.pluginInsertFailed', { name: title, error: 'invalid package name' }), 4200)
        return
      }
      const ctx = runtime.ctx
      if (!ctx) return
      if (!runtime.sessionId) {
        showToast('error', translate('toast.noSession'))
        return
      }
      try {
        const layout = ctx.get('layout')
        const panel = layout && layout.panelInfo && typeof layout.panelInfo.getSnapshot === 'function'
          ? layout.panelInfo.getSnapshot()
          : undefined
        if (!panel || panel.activePanelId !== null) {
          showToast('error', translate('toast.commandNeedsConversation'), 4200)
          return
        }
      } catch {
        showToast('error', translate('toast.commandNeedsConversation'), 4200)
        return
      }
      try {
        const sessions = ctx.get('sessions')
        const actx = sessions && typeof sessions.scope === 'function' ? sessions.scope(runtime.sessionId) : undefined
        if (!actx) throw new Error(translate('toast.noSession'))
        const conversation = actx.get('conversation')
        const input = conversation && conversation.input && typeof conversation.input.for === 'function'
          ? conversation.input.for(actx)
          : undefined
        if (!input) throw new Error(translate('toast.composerUnavailable'))
        const state = input.state && typeof input.state.getSnapshot === 'function' ? input.state.getSnapshot() : undefined
        if (state && (state.phase === 'adjudicating' || state.phase === 'claimed'
          || state.phase === 'submitting' || state.phase === 'sending')) {
          showToast('error', translate('toast.composerBusy', { name: title }), 3600)
          return
        }
        if (typeof input.addReferences === 'function') {
          const inserted = input.addReferences([{
            source: 'plugin',
            ref: mention,
            label: title,
            clipboardText: mention,
          }])
          if (!inserted) {
            showToast('error', translate('toast.pluginInsertFailed', {
              name: title,
              error: translate('toast.composerUnavailable'),
            }), 4200)
            return
          }
          if (typeof input.focus === 'function') input.focus()
          showToast('success', translate('toast.pluginInserted', { name: title }), 2800)
          return
        }
        // Older DSH clients have no reference insertion; the canonical mention
        // text still reaches the same Host parser when the message is sent.
        if (typeof input.setDraft !== 'function') throw new Error(translate('toast.composerUnavailable'))
        const currentDraft = state && typeof state.draft === 'string' ? state.draft : ''
        const hasContent = currentDraft.trim() !== ''
        const hasReferences = state && Array.isArray(state.occurrences) && state.occurrences.length > 0
        if (hasReferences) {
          showToast('error', translate('toast.composerNotEmpty', { name: title }), 4200)
          return
        }
        const separator = hasContent && !/\s$/u.test(currentDraft) ? ' ' : ''
        input.setDraft(currentDraft + separator + mention)
        if (typeof input.focus === 'function') input.focus()
        showToast('success', translate('toast.pluginInsertedLegacy', { name: title }), 3200)
      } catch (failure) {
        showToast('error', translate('toast.pluginInsertFailed', { name: title, error: textError(failure) }), 4200)
      }
    }

    async function controlDshWindow(action) {
      try {
        const response = await fetch(WINDOW_API, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action }),
          cache: 'no-store',
          credentials: 'same-origin',
        })
        const body = await response.json().catch(() => null)
        if (!response.ok || !body || body.ok !== true) {
          const code = body && typeof body.code === 'string' ? body.code : ''
          reportDiag('window-action', {
            action,
            status: response.status,
            code,
            error: body && typeof body.error === 'string' ? body.error : null,
          })
          if (code === 'unsupported') {
            showToast('error', translate('toast.windowUnsupported'), 3600)
            return
          }
          if (code === 'no-window') {
            showToast('error', translate('toast.windowNotFound'), 4200)
            return
          }
          throw new Error(body && body.error ? body.error : 'HTTP ' + response.status)
        }
        reportDiag('window-action', {
          action,
          status: response.status,
          state: body.state,
          visible: body.visible === true,
        })
        if (action === 'minimize') {
          if (body.state !== 'minimized') {
            throw new Error(`the window state stayed ${String(body.state || 'unknown')}`)
          }
          showToast('success', translate('toast.windowMinimized'), 2200)
        } else if (body.state === 'maximized') {
          showToast('success', translate('toast.windowMaximized'), 2200)
        } else {
          showToast('success', translate('toast.windowRestored'), 2200)
        }
      } catch (failure) {
        reportDiag('window-action', { action, phase: 'error', error: textError(failure) })
        showToast('error', translate('toast.windowFailed', { error: textError(failure) }), 4200)
      }
    }

    function triggerShortcut(cell) {
      const keys = normalizeShortcut(cell.keys)
      if (keys === null) return
      const registered = matchShortcutEntry(keys)
      if (registered !== undefined) {
        try {
          if (invokeRegisteredShortcut(registered.id, registered.label || registered.id)) return
        } catch (failure) {
          reportDiag('shortcut-invoke-failed', {
            id: registered.id,
            error: textError(failure).slice(0, 300),
          })
        }
      }
      try {
        const service = shortcutService()
        // On Desktop Windows/macOS DSH resolves configurable bindings from the
        // native keyboard bridge; a DOM KeyboardEvent never reaches them, so a
        // recorded combination that is not a live DSH binding cannot run there.
        if (service && service.runtime === 'desktop' && (service.platform === 'windows' || service.platform === 'macos')) {
          showToast('error', translate('toast.shortcutDesktopUnavailable'), 4200)
          return
        }
        const event = new KeyboardEvent('keydown', {
          key: keys.key || '',
          code: keys.code || codeForKey(keys.key),
          ctrlKey: keys.ctrl,
          altKey: keys.alt,
          shiftKey: keys.shift,
          metaKey: keys.meta,
          bubbles: true,
          cancelable: true,
          composed: true,
        })
        window.dispatchEvent(event)
        showToast('success', translate('toast.shortcutSent', { keys: formatShortcut(keys) }), 2600)
      } catch (failure) {
        showToast('error', translate('toast.shortcutFailed', { error: textError(failure) }), 4200)
      }
    }

    function triggerDshShortcut(cell) {
      const id = typeof cell.id === 'string' ? cell.id : ''
      if (id === '') return
      const entry = shortcutEntryById(id)
      const name = cellTitle(cell)
      if (entry === undefined) {
        showToast('error', translate('toast.shortcutUnavailable'), 4200)
        return
      }
      try {
        if (invokeRegisteredShortcut(id, name)) return
      } catch (failure) {
        reportDiag('shortcut-invoke-failed', { id, error: textError(failure).slice(0, 300) })
      }
      if (entry.binding && dispatchShortcutBinding(entry.binding)) {
        showToast('success', translate('toast.shortcutSent', { keys: shortcutKeyText(entry) }), 2600)
        return
      }
      showToast('error', translate('toast.shortcutUnavailable'), 4200)
    }

    function openPanel(cell) {
      const ctx = runtime.ctx
      if (!ctx) return
      const label = cellTitle(cell)
      try {
        if (typeof runtime.closeSettings === 'function') {
          try {
            runtime.closeSettings()
          } catch {
            // The settings shell may already be gone.
          }
        }
        const layout = ctx.get('layout')
        if (!layout || typeof layout.selectPanel !== 'function') {
          throw new Error('layout service unavailable')
        }
        layout.selectPanel(cell.id)
        showToast('success', translate('toast.panelOpened', { name: label }))
      } catch (failure) {
        const raw = textError(failure)
        if (/not registered/i.test(raw)) {
          showToast('error', translate('toast.panelUnavailable', { name: label }), 4200)
          return
        }
        showToast('error', translate('toast.panelFailed', { name: label, error: raw }), 4200)
      }
    }

    function executeCell(cell) {
      if (isEmptyCell(cell)) return
      if (cell.type === 'command') fillCommand(cell)
      else if (cell.type === 'panel') openPanel(cell)
      else if (cell.type === 'pluginRef') insertPluginReference(cell)
      else if (cell.type === 'permission') void switchPermission(cell)
      else if (cell.type === 'mode') void switchMode(cell)
      else if (cell.type === 'windowMinimize') void controlDshWindow('minimize')
      else if (cell.type === 'windowMaximize') void controlDshWindow('maximize')
      else if (cell.type === 'shortcut') triggerShortcut(cell)
      else if (cell.type === 'dshShortcut') triggerDshShortcut(cell)
      else if (cell.type === 'custom') fillCustom(cell)
    }

    /* ------------------------------------------------------------------ */
    /* Sessions                                                           */
    /* ------------------------------------------------------------------ */

    function selectMainSession(state) {
      if (!state || !state.byId) return undefined
      const ids = Array.isArray(state.ids) ? state.ids : Object.keys(state.byId)
      for (const id of ids) {
        const row = state.byId[id]
        if (row && (row.retainedBy ? row.retainedBy.mainView : 0) > 0) return id
      }
      return undefined
    }

    function useCurrentSession(useSessions) {
      const selector = typeof useSessions === 'function' ? useSessions : null
      if (selector === null) return undefined
      try {
        return selector(selectMainSession)
      } catch {
        return undefined
      }
    }

    /* ------------------------------------------------------------------ */
    /* Wheel geometry                                                     */
    /* ------------------------------------------------------------------ */

    function radii(size, deadZone) {
      const outer = Math.round(size / 2) - 7
      const inner = Math.round(clamp(deadZone, 32, outer * 0.52))
      const middle = Math.round(inner + (outer - inner) * 0.54)
      return { outer, inner, middle }
    }

    function pickCell(center, size, deadZone, x, y) {
      const geometry = radii(size, deadZone)
      const dx = x - center.x
      const dy = y - center.y
      const distance = Math.hypot(dx, dy)
      if (distance < geometry.inner) return null
      if (distance > geometry.outer + 4) return null
      const inner = distance <= geometry.middle
      const count = inner ? INNER_COUNT : OUTER_COUNT
      const step = (Math.PI * 2) / count
      let angle = Math.atan2(dx, -dy)
      if (angle < 0) angle += Math.PI * 2
      const index = Math.round(angle / step) % count
      return { ring: inner ? 'inner' : 'outer', index, cellIndex: inner ? index : INNER_COUNT + index }
    }

    function polarPoint(cx, cy, radius, angle) {
      return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]
    }

    function sectorPath(cx, cy, inner, outer, start, end) {
      const [x0, y0] = polarPoint(cx, cy, outer, start)
      const [x1, y1] = polarPoint(cx, cy, outer, end)
      const [x2, y2] = polarPoint(cx, cy, inner, end)
      const [x3, y3] = polarPoint(cx, cy, inner, start)
      const large = end - start > Math.PI ? 1 : 0
      return (
        'M' + x0.toFixed(2) + ' ' + y0.toFixed(2) +
        'A' + outer.toFixed(2) + ' ' + outer.toFixed(2) + ' 0 ' + large + ' 1 ' + x1.toFixed(2) + ' ' + y1.toFixed(2) +
        'L' + x2.toFixed(2) + ' ' + y2.toFixed(2) +
        'A' + inner.toFixed(2) + ' ' + inner.toFixed(2) + ' 0 ' + large + ' 0 ' + x3.toFixed(2) + ' ' + y3.toFixed(2) +
        'Z'
      )
    }

    function cellAngleAt(index) {
      const inner = index < INNER_COUNT
      const local = inner ? index : index - INNER_COUNT
      const count = inner ? INNER_COUNT : OUTER_COUNT
      return -Math.PI / 2 + local * ((Math.PI * 2) / count)
    }

    /*
     * The expressive themes get a small Canvas backdrop inside the settings
     * preview stage only. It is deliberately isolated from the wheel geometry:
     * the SVG stays crisp and accessible, while the canvas paints light,
     * ribbons and motes behind the preview wheel. The live overlay never mounts
     * this component, so opening the wheel leaves the surrounding GUI visible.
     * The draw routine follows the reference design's parameters (30 fps cap, a
     * pointer-centred glass glow and screen-blended pink ribbons) and skips
     * every animation for prefers-reduced-motion.
     */
    function ThemeAmbient(props) {
      const theme = normalizeTheme(props.theme)
      const canvasRef = useRef(null)

      useEffect(() => {
        const canvas = canvasRef.current
        if (!canvas) return undefined
        const ctx = canvas.getContext('2d')
        if (!ctx) return undefined

        let width = 0
        let height = 0
        let frame = 0
        let lastPaint = 0
        let stopped = false
        const pointer = { x: 0.53, y: 0.46 }
        const motionQuery = typeof window.matchMedia === 'function'
          ? window.matchMedia('(prefers-reduced-motion: reduce)')
          : null
        let reduced = motionQuery !== null && motionQuery.matches
        const animated = theme === 'glass' || theme === 'pink'
        const colors =
          {
            dark: ['#aeb9d0', '#5e6a82'],
            light: ['#fff4dc', '#bdc7d1'],
            glass: ['#52d8ff', '#596cff', '#aff8ff'],
            pink: ['#ff4fa3', '#ff8bc9', '#d32678'],
          }[theme] || ['#8aa']

        function glow(x, y, radius, inner, outer) {
          const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
          gradient.addColorStop(0, inner)
          gradient.addColorStop(1, outer)
          return gradient
        }

        function paint(now) {
          if (width < 1 || height < 1) return
          const phase = now * 0.00018
          const px = pointer.x * width
          const py = pointer.y * height
          const scale = Math.max(0.68, Math.min(1.28, Math.max(width, height) / 1000))
          ctx.clearRect(0, 0, width, height)

          if (theme === 'glass') {
            ctx.save()
            for (let i = 0; i < 5; i += 1) {
              const x = px + (i - 2) * width * 0.16 + Math.sin(phase * 5 + i) * 70 * scale
              const y = py + Math.cos(phase * 4 + i * 0.8) * 100 * scale
              ctx.fillStyle = glow(x, y, width * 0.33, colors[i % 3] + '42', 'rgba(0,0,0,0)')
              ctx.fillRect(0, 0, width, height)
            }
            ctx.globalCompositeOperation = 'screen'
            for (let i = 0; i < 8; i += 1) {
              const y = height * (0.18 + i * 0.095) + Math.sin(phase * 9 + i) * 17 * scale
              ctx.beginPath()
              ctx.moveTo(0, y)
              ctx.bezierCurveTo(
                width * 0.28,
                y - 70 * scale + Math.sin(phase * 4 + i) * 25 * scale,
                width * 0.64,
                y + 65 * scale,
                width,
                y - 28 * scale,
              )
              ctx.strokeStyle = colors[i % 3] + '29'
              ctx.lineWidth = (2 + (i % 3) * 2) * scale
              ctx.shadowBlur = 22 * scale
              ctx.shadowColor = colors[i % 3]
              ctx.stroke()
            }
            ctx.restore()
          } else if (theme === 'pink') {
            ctx.save()
            ctx.globalCompositeOperation = 'screen'
            for (let i = 0; i < 7; i += 1) {
              const y = height * (0.25 + i * 0.09)
              ctx.beginPath()
              ctx.moveTo(-30 * scale, y)
              ctx.bezierCurveTo(
                width * 0.25,
                y + Math.sin(phase * 8 + i) * 95 * scale,
                width * 0.72,
                y - 90 * scale + Math.cos(phase * 6 + i) * 80 * scale,
                width + 30 * scale,
                y + Math.sin(phase * 5 + i) * 45 * scale,
              )
              const gradient = ctx.createLinearGradient(0, y, width, y)
              gradient.addColorStop(0, colors[i % 3] + '00')
              gradient.addColorStop(0.48, colors[i % 3] + '47')
              gradient.addColorStop(1, colors[(i + 1) % 3] + '00')
              ctx.strokeStyle = gradient
              ctx.lineWidth = (24 + (i % 3) * 11) * scale
              ctx.shadowBlur = 35 * scale
              ctx.shadowColor = colors[i % 3]
              ctx.stroke()
            }
            ctx.restore()
          } else {
            ctx.fillStyle = glow(px, py, width * 0.38, colors[0] + '16', 'rgba(0,0,0,0)')
            ctx.fillRect(0, 0, width, height)
          }

          if (animated) {
            ctx.save()
            for (const mote of AMBIENT_MOTES) {
              const x = (mote.x * width + Math.sin(phase * 8 + mote.seed) * 18 * scale + width) % width
              // Keep the wrapped value non-negative: JavaScript's remainder
              // keeps the dividend's sign, which would hide motes after a few
              // minutes of upward travel.
              const y = (((mote.y * height - phase * mote.speed * 120 * scale) % height) + height) % height
              ctx.beginPath()
              ctx.arc(x, y, mote.r * scale, 0, Math.PI * 2)
              ctx.fillStyle = colors[Math.floor(mote.seed) % colors.length] + '65'
              ctx.shadowColor = colors[0]
              ctx.shadowBlur = (theme === 'glass' ? 11 : 6) * scale
              ctx.fill()
            }
            ctx.restore()
          }
        }

        function resize() {
          const rect = canvas.getBoundingClientRect()
          if (rect.width < 1 || rect.height < 1) return
          width = rect.width
          height = rect.height
          const dpr = Math.min(window.devicePixelRatio || 1, 2)
          canvas.width = Math.max(1, Math.round(width * dpr))
          canvas.height = Math.max(1, Math.round(height * dpr))
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
          if (!animated || reduced) paint(0)
        }

        function loop(now) {
          if (stopped) return
          frame = requestAnimationFrame(loop)
          if (now - lastPaint < 32) return
          lastPaint = now
          paint(now)
        }

        function syncMotion() {
          if (stopped || motionQuery === null) return
          const next = motionQuery.matches
          if (next === reduced) return
          reduced = next
          cancelAnimationFrame(frame)
          frame = 0
          if (next) {
            if (animated) paint(0)
          } else if (animated) {
            lastPaint = 0
            frame = requestAnimationFrame(loop)
          }
        }

        function onPointerMove(event) {
          const rect = canvas.getBoundingClientRect()
          if (rect.width < 1 || rect.height < 1) return
          const x = (event.clientX - rect.left) / rect.width
          const y = (event.clientY - rect.top) / rect.height
          if (x < 0 || x > 1 || y < 0 || y > 1) return
          pointer.x = x
          pointer.y = y
          if (!animated) paint(0)
        }

        resize()
        const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null
        if (observer) observer.observe(canvas)
        else window.addEventListener('resize', resize)
        window.addEventListener('pointermove', onPointerMove, { passive: true })
        if (motionQuery) {
          if (typeof motionQuery.addEventListener === 'function') motionQuery.addEventListener('change', syncMotion)
          else if (typeof motionQuery.addListener === 'function') motionQuery.addListener(syncMotion)
        }
        if (animated && !reduced) frame = requestAnimationFrame(loop)

        return () => {
          stopped = true
          cancelAnimationFrame(frame)
          if (observer) observer.disconnect()
          else window.removeEventListener('resize', resize)
          window.removeEventListener('pointermove', onPointerMove)
          if (motionQuery) {
            if (typeof motionQuery.removeEventListener === 'function') motionQuery.removeEventListener('change', syncMotion)
            else if (typeof motionQuery.removeListener === 'function') motionQuery.removeListener(syncMotion)
          }
        }
      }, [theme])

      return h('canvas', {
        ref: canvasRef,
        className: 'wm-ambient-canvas',
        'aria-hidden': true,
      })
    }

    /*
     * One wheel geometry paints all four themes. Each theme supplies the
     * gradient stops, hairline stroke, hub, glow and backdrop tokens, so the
     * targets, hit areas and drag behaviour never fork between appearances.
     * Every wedge is rounded to its own two-colour facet gradient; selection
     * brightens the whole sector and adds the themed accent outline plus glow.
     */
    function WheelSurface(props) {
      const size = props.size
      const deadZone = props.deadZone
      const geometry = radii(size, deadZone)
      const cx = Math.round(size / 2)
      const cy = Math.round(size / 2)
      const interactive = props.interactive === true
      const selected = props.selected
      const theme = normalizeTheme(props.theme || props.skin)
      const glass = theme === 'glass'
      const trackPointer = props.trackPointer === true
      const groupRefs = useRef([])
      const innerStep = (Math.PI * 2) / INNER_COUNT
      const outerStep = (Math.PI * 2) / OUTER_COUNT
      const cells = props.cells
      const compact = size < 300
      // Slivers are kept close to the reference's hairline seams. The hit
      // paths still cover the whole band, so the small visual gap never creates
      // a dead strip between two cells.
      const inset = Math.max(0.35, Math.min(0.65, size * 0.0012))
      // The settings preview parks the pointer glaze on the selected cell. The
      // live overlay instead moves the gradient under the pointer (see
      // WheelOverlay); it starts at the hub while the pointer is in the dead zone.
      const hasSelection = typeof selected === 'number'
      const lightAngle = hasSelection ? cellAngleAt(selected) : 0
      const lightDX = Math.cos(lightAngle)
      const lightDY = Math.sin(lightAngle)
      const glazeOffset = hasSelection && !trackPointer ? geometry.outer * 0.34 : 0
      const glazeX = Math.round(cx + lightDX * glazeOffset)
      const glazeY = Math.round(cy + lightDY * glazeOffset)
      const glazeRadius = Math.max(54, geometry.outer * 0.6)
      const instanceRef = useRef(null)
      if (instanceRef.current === null) {
        WHEEL_UID += 1
        instanceRef.current = 'wmw' + WHEEL_UID
      }
      const gradientIds = {
        facetA: instanceRef.current + '-facet-a',
        facetB: instanceRef.current + '-facet-b',
        hub: instanceRef.current + '-hub',
        glaze: instanceRef.current + '-glaze',
      }

      const surfaceRef = useRef(null)
      const chipRef = useRef(null)
      const dragRef = useRef(null)
      const pointerRef = useRef({ x: 0, y: 0 })
      const suppressClickRef = useRef(0)
      const cellsRef = useRef(cells)
      cellsRef.current = cells
      const propsRef = useRef(props)
      propsRef.current = props
      const [dragView, setDragView] = useState(null)
      const canDrag = interactive && typeof props.onSwap === 'function'

      function pickCellAt(clientX, clientY) {
        const element = surfaceRef.current
        if (!element) return null
        const rect = element.getBoundingClientRect()
        const picked = pickCell(
          { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
          size,
          deadZone,
          clientX,
          clientY,
        )
        return picked ? picked.cellIndex : null
      }

      function placeDragChip(clientX, clientY) {
        const element = surfaceRef.current
        if (!element) return
        const rect = element.getBoundingClientRect()
        pointerRef.current = {
          x: Math.round(clientX - rect.left),
          y: Math.round(clientY - rect.top),
        }
        const chip = chipRef.current
        if (chip) {
          chip.style.left = pointerRef.current.x + 'px'
          chip.style.top = pointerRef.current.y + 'px'
        }
      }

      function finishCellDrag(commit, event) {
        const session = dragRef.current
        if (!session) return
        dragRef.current = null
        const wasActive = session.active
        try {
          if (typeof session.cleanup === 'function') session.cleanup()
        } catch {
          // The listeners may already be gone.
        }
        if (!wasActive) return
        setDragView(null)
        document.documentElement.classList.remove('wm-dragging')
        suppressClickRef.current = performance.now() + 400
        if (!commit) return
        const target = event ? pickCellAt(event.clientX, event.clientY) : null
        if (target === null || target === session.from) return
        const onSwap = propsRef.current.onSwap
        if (typeof onSwap === 'function') onSwap(session.from, target)
      }

      function moveCellDrag(event) {
        const session = dragRef.current
        if (!session) return
        if (!session.active) {
          const distance = Math.hypot(event.clientX - session.startX, event.clientY - session.startY)
          if (distance < DRAG_START_DISTANCE) return
          session.active = true
          document.documentElement.classList.add('wm-dragging')
          placeDragChip(event.clientX, event.clientY)
          session.target = pickCellAt(event.clientX, event.clientY)
          setDragView({ from: session.from, target: session.target })
          return
        }
        event.preventDefault()
        placeDragChip(event.clientX, event.clientY)
        const target = pickCellAt(event.clientX, event.clientY)
        if (target !== session.target) {
          session.target = target
          setDragView(previous => (previous === null ? previous : { ...previous, target }))
        }
      }

      function beginCellDrag(event, index) {
        if (!canDrag || event.button !== 0 || event.pointerType === 'touch') return
        if (isEmptyCell(cellsRef.current[index])) return
        finishCellDrag(false)
        const session = {
          from: index,
          startX: event.clientX,
          startY: event.clientY,
          active: false,
          target: null,
          cleanup: null,
        }
        const onMove = moveEvent => moveCellDrag(moveEvent)
        const onUp = upEvent => {
          if (upEvent.button !== 0) return
          finishCellDrag(true, upEvent)
        }
        const onCancel = () => finishCellDrag(false)
        const onKey = keyEvent => {
          if (keyEvent.key !== 'Escape') return
          keyEvent.preventDefault()
          keyEvent.stopPropagation()
          finishCellDrag(false)
        }
        const onBlur = () => finishCellDrag(false)
        const onScroll = () => finishCellDrag(false)
        window.addEventListener('pointermove', onMove, true)
        window.addEventListener('pointerup', onUp, true)
        window.addEventListener('pointercancel', onCancel, true)
        window.addEventListener('keydown', onKey, true)
        window.addEventListener('blur', onBlur)
        document.addEventListener('scroll', onScroll, true)
        session.cleanup = () => {
          window.removeEventListener('pointermove', onMove, true)
          window.removeEventListener('pointerup', onUp, true)
          window.removeEventListener('pointercancel', onCancel, true)
          window.removeEventListener('keydown', onKey, true)
          window.removeEventListener('blur', onBlur)
          document.removeEventListener('scroll', onScroll, true)
        }
        dragRef.current = session
      }

      useEffect(
        () => () => {
          if (dragRef.current === null) return
          const cleanup = dragRef.current.cleanup
          dragRef.current = null
          try {
            if (typeof cleanup === 'function') cleanup()
          } catch {
            // The listeners may already be gone.
          }
          document.documentElement.classList.remove('wm-dragging')
        },
        [],
      )

      const sectors = []
      for (let index = 0; index < CELL_COUNT; index += 1) {
        const inner = index < INNER_COUNT
        const count = inner ? INNER_COUNT : OUTER_COUNT
        const step = inner ? innerStep : outerStep
        const bandInner = inner ? geometry.inner : geometry.middle
        const bandOuter = inner ? geometry.middle : geometry.outer
        const midRadius = (bandInner + bandOuter) / 2
        const angle = cellAngleAt(index)
        const pad = 0.3 / midRadius
        // All four themes share the same wedge geometry. Each path carries its
        // own hairline stroke, so the seams read as fine shared dividers.
        const path = sectorPath(cx, cy, bandInner + inset, bandOuter - inset, angle - step / 2 + pad, angle + step / 2 - pad)
        // The whole band stays clickable, so the seam between two cells never
        // becomes a dead strip during a drag.
        const hitPath = sectorPath(cx, cy, bandInner, bandOuter, angle - step / 2, angle + step / 2)
        const cell = cells[index] || emptyCell()
        const isEmpty = isEmptyCell(cell)
        const isSelected = selected === index
        const isDragSource = dragView !== null && dragView.from === index
        const isDropTarget = dragView !== null && dragView.target === index
        const label = cellShortLabel(cell)
        const fontSize = inner ? (compact ? 10.5 : 12) : (compact ? 9.3 : 10.5)
        const arcWidth = (Math.PI * 2 * midRadius) / count
        const lines = splitLabel(label, arcWidth * 0.86, fontSize)
        const lineStep = fontSize + 2
        const firstY = lines.length > 1 ? -((lines.length - 1) * lineStep) / 2 + fontSize * 0.35 : fontSize * 0.35
        const groupTransform =
          `translate(${Math.round(cx + Math.cos(angle) * midRadius)} ` +
          `${Math.round(cy + Math.sin(angle) * midRadius)})`
        const content = lines.map((line, lineIndex) =>
          h(
            'text',
            {
              key: 'text-' + lineIndex,
              x: 0,
              y: Math.round(firstY + lineIndex * lineStep),
              className:
                'wm-cell-text' +
                (inner ? ' is-inner' : ' is-outer') +
                (isSelected ? ' is-selected' : ''),
              style: { fontSize: fontSize + 'px' },
            },
            line,
          ),
        )

        sectors.push(
          h(
            'g',
            {
              key: 'sector-' + index,
              className:
                'wm-sector' +
                (isEmpty ? ' is-empty' : '') +
                (isSelected ? ' is-selected' : '') +
                (interactive ? ' is-interactive' : '') +
                (canDrag && !isEmpty ? ' is-draggable' : '') +
                (isDragSource ? ' is-drag-source' : '') +
                (isDropTarget ? ' is-drop-target' : ''),
              role: interactive ? 'button' : undefined,
              tabIndex: interactive ? (isSelected ? 0 : -1) : undefined,
              ref: interactive
                ? element => {
                    groupRefs.current[index] = element
                  }
                : undefined,
              'aria-label': translate('settings.cell', { n: index + 1 }) + ': ' + (label || translate('settings.emptyType')),
              'aria-pressed': interactive ? isSelected : undefined,
              onPointerDown: interactive ? event => beginCellDrag(event, index) : undefined,
              onClick: interactive
                ? event => {
                    event.preventDefault()
                    if (performance.now() < suppressClickRef.current) return
                    props.onSelect(index)
                  }
                : undefined,
              onDoubleClick: interactive
                ? event => {
                    event.preventDefault()
                    if (performance.now() < suppressClickRef.current) return
                    if (typeof props.onOpenCell === 'function') props.onOpenCell(index)
                  }
                : undefined,
              onKeyDown: interactive
                ? event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      if (typeof props.onOpenCell === 'function') props.onOpenCell(index)
                      else props.onSelect(index)
                      return
                    }
                    if (
                      event.key === 'ArrowRight' ||
                      event.key === 'ArrowDown' ||
                      event.key === 'ArrowLeft' ||
                      event.key === 'ArrowUp'
                    ) {
                      event.preventDefault()
                      const delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1
                      const next = (index + delta + CELL_COUNT) % CELL_COUNT
                      props.onSelect(next)
                      requestAnimationFrame(() => {
                        const element = groupRefs.current[next]
                        if (element && typeof element.focus === 'function') element.focus()
                      })
                    }
                  }
                : undefined,
            },
            h('path', { d: hitPath, className: 'wm-sector-hit' }),
            h('path', {
              d: path,
              className: 'wm-sector-shape',
              fill: 'url(#' + (index % 2 ? gradientIds.facetB : gradientIds.facetA) + ')',
            }),
            h('g', { className: 'wm-cell-group', transform: groupTransform }, ...content),
          ),
        )
      }

      const selectedCell = typeof selected === 'number' ? cells[selected] : null
      let centerTitle = translate('wheel.idleTitle')
      let centerSub = translate('wheel.idleHint')
      let centerKind = ''
      let centerHint = ''
      if (interactive) {
        centerTitle = selectedCell ? cellTitle(selectedCell) : translate('wheel.emptyTitle')
        centerSub = selectedCell && !isEmptyCell(selectedCell) ? cellKind(selectedCell) : translate('settings.emptyType')
        centerHint = ''
      } else if (selectedCell) {
        centerTitle = cellTitle(selectedCell)
        centerKind = cellKind(selectedCell)
        centerSub = ''
        centerHint = isEmptyCell(selectedCell)
          ? translate('wheel.emptyHint')
          : selectedCell.type === 'panel'
            ? translate('wheel.open')
            : selectedCell.type === 'pluginRef'
              ? translate('wheel.pluginRefHint')
              : selectedCell.type === 'permission'
                ? translate('wheel.permissionHint')
                : selectedCell.type === 'mode'
                  ? translate('wheel.modeHint')
                    : WINDOW_TYPES.has(selectedCell.type)
                      ? translate('wheel.windowHint')
                      : selectedCell.type === 'shortcut' || selectedCell.type === 'dshShortcut'
                        ? translate('wheel.trigger')
                        : translate('wheel.fill')
      }

      const hubSize = Math.max(76, geometry.inner * 2 - 20)
      const themeDefs = h(
        'defs',
        null,
        h(
          'linearGradient',
          { id: gradientIds.facetA, x1: '0', y1: '0', x2: '1', y2: '1' },
          h('stop', { offset: '0', className: 'wm-stop-hi' }),
          h('stop', { offset: '1', className: 'wm-stop-slice' }),
        ),
        h(
          'linearGradient',
          { id: gradientIds.facetB, x1: '1', y1: '0', x2: '0', y2: '1' },
          h('stop', { offset: '0', className: 'wm-stop-slice2' }),
          h('stop', { offset: '1', className: 'wm-stop-hi' }),
        ),
        h(
          'radialGradient',
          { id: gradientIds.hub },
          h('stop', { offset: '0', className: 'wm-stop-hub-hi' }),
          h('stop', { offset: '1', className: 'wm-stop-center' }),
        ),
        h(
          'radialGradient',
          {
            id: gradientIds.glaze,
            gradientUnits: 'userSpaceOnUse',
            cx: glazeX,
            cy: glazeY,
            r: glazeRadius,
            ref: props.glazeRef,
          },
          h('stop', { offset: '0', stopColor: '#ffffff', stopOpacity: '.2' }),
          h('stop', { offset: '.35', stopColor: 'var(--wm-theme-accent)', stopOpacity: '.09' }),
          h('stop', { offset: '1', stopColor: '#ffffff', stopOpacity: '0' }),
        ),
      )
      const hubRadius = Math.max(24, geometry.inner - 1.2)
      const sheetRadius = geometry.outer

      return h(
        'div',
        {
          className:
            'wm-wheel-surface wm-skin-' +
            theme +
            (trackPointer ? ' is-pointer-tracking' : '') +
            (dragView === null ? '' : ' is-dragging'),
          'data-wm-theme': theme,
          ref: surfaceRef,
          style: { width: size + 'px', height: size + 'px' },
        },
        glass
          ? h('div', {
              className: 'wm-glass-sheet',
              'aria-hidden': true,
              style: {
                left: cx - sheetRadius + 'px',
                top: cy - sheetRadius + 'px',
                width: sheetRadius * 2 + 'px',
                height: sheetRadius * 2 + 'px',
              },
            })
          : null,
        h(
          'svg',
          {
            className: 'wm-main',
            width: size,
            height: size,
            viewBox: '0 0 ' + size + ' ' + size,
            'aria-hidden': interactive ? undefined : true,
            focusable: 'false',
          },
          themeDefs,
          h('circle', { cx: cx, cy: cy, r: geometry.outer, className: 'wm-disc' }),
          sectors,
          h('circle', {
            cx: cx,
            cy: cy,
            r: geometry.outer,
            className: 'wm-pointer-glaze',
            fill: 'url(#' + gradientIds.glaze + ')',
            pointerEvents: 'none',
          }),
          h('circle', {
            cx: cx,
            cy: cy,
            r: hubRadius,
            className: 'wm-hub-fill',
            fill: 'url(#' + gradientIds.hub + ')',
          }),
        ),
        h(
          'div',
          {
            className: 'wm-center',
            style: {
              width: hubSize + 'px',
              height: hubSize + 'px',
              left: Math.round(cx - hubSize / 2) + 'px',
              top: Math.round(cy - hubSize / 2) + 'px',
            },
          },
          centerKind ? h('div', { className: 'wm-center-kind' }, centerKind) : null,
          h('div', { className: 'wm-center-title' }, centerTitle),
          centerSub ? h('div', { className: 'wm-center-sub' }, centerSub) : null,
          centerHint ? h('div', { className: 'wm-center-hint' }, centerHint) : null,
        ),
        dragView === null
          ? null
          : h(
              'div',
              {
                className: 'wm-drag-chip',
                ref: chipRef,
                role: 'presentation',
                style: {
                  left: pointerRef.current.x + 'px',
                  top: pointerRef.current.y + 'px',
                },
              },
              h(
                'span',
                { className: 'wm-drag-chip-label' },
                cellShortLabel(cells[dragView.from] || emptyCell()) || translate('settings.emptyType'),
              ),
              h('span', { className: 'wm-drag-chip-hint' }, translate('settings.dragChipHint')),
            ),
      )
    }

    /* ------------------------------------------------------------------ */
    /* Overlay and trigger                                                */
    /* ------------------------------------------------------------------ */

    function WheelOverlay(props) {
      const config = useStore(runtime.config)
      useStore(runtime.panels)
      useStore(runtime.commands)
      useStore(runtime.plugins)
      useStore(runtime.permissionCatalog)
      useStore(runtime.modeCatalog)
      const toast = useStore(runtime.toast)
      useStore(runtime.localeTick)
      useStore(runtime.shortcutCatalog)
      const [wheel, setWheel] = useState(null)
      const sessionId = useCurrentSession(props.useSessions)
      const configRef = useRef(config)
      configRef.current = config
      const theme = normalizeTheme(config.skin)

      const pointer = useRef({
        phase: 'idle',
        startX: 0,
        startY: 0,
        center: { x: 0, y: 0 },
        size: 0,
        selected: null,
        suppressUntil: 0,
        guardUntil: 0,
      })
      const glazeRef = useRef(null)

      useEffect(() => {
        if (typeof sessionId === 'string' && sessionId !== '') {
          reportDiag('session', { has: true })
          setSession(sessionId)
        } else {
          setSession(null)
        }
      }, [sessionId])

      useEffect(() => {
        if (typeof sessionId === 'string' && sessionId !== '') void ensureCommands(sessionId)
      }, [sessionId])

      useEffect(() => {
        const currentPointer = pointer.current

        function resetPointer() {
          currentPointer.phase = 'idle'
          currentPointer.selected = null
          currentPointer.size = 0
          document.documentElement.classList.remove(OPEN_CLASS)
          setWheel(null)
        }

        function closeCancel() {
          if (currentPointer.phase === 'idle') return
          resetPointer()
        }

        function computeSize(cfg) {
          const viewport = Math.min(window.innerWidth, window.innerHeight)
          // Never let the preferred diameter exceed the usable viewport; the
          // 120 px floor only keeps a degenerate window from producing 0.
          const available = Math.min(window.innerWidth - 20, window.innerHeight - 20, viewport - 12)
          const raw = Math.min(cfg.trigger.size, available)
          // An even size keeps the centre, the rim and the hairlines on whole pixels.
          return Math.max(120, Math.round(raw / 2) * 2)
        }

        function normalizeCenter(x, y, size) {
          const margin = 8
          const half = size / 2
          return {
            x: clamp(x, half + margin, Math.max(half + margin, window.innerWidth - half - margin)),
            y: clamp(y, half + margin, Math.max(half + margin, window.innerHeight - half - margin)),
          }
        }

        function openAt(event, cfg) {
          const size = computeSize(cfg)
          const center = normalizeCenter(currentPointer.startX, currentPointer.startY, size)
          currentPointer.phase = 'open'
          currentPointer.center = center
          currentPointer.size = size
          document.documentElement.classList.add(OPEN_CLASS)
          currentPointer.selected = null
          setWheel({ center, size, selected: null })
          const pointerX = event.clientX
          const pointerY = event.clientY
          requestAnimationFrame(() => updateGlaze(pointerX, pointerY))
          if (event.cancelable) event.preventDefault()
        }

        function updateSelection(event, cfg) {
          if (currentPointer.phase !== 'open') return
          const picked = pickCell(
            currentPointer.center,
            currentPointer.size,
            cfg.trigger.deadZone,
            event.clientX,
            event.clientY,
          )
          const next = picked ? picked.cellIndex : null
          if (next === currentPointer.selected) return
          currentPointer.selected = next
          setWheel(previous => (previous ? { ...previous, selected: next } : previous))
        }

        function updateGlaze(clientX, clientY) {
          const glaze = glazeRef.current
          if (
            glaze === null ||
            currentPointer.phase !== 'open' ||
            currentPointer.size <= 0
          ) {
            return
          }
          const dx = clientX - currentPointer.center.x
          const dy = clientY - currentPointer.center.y
          const max = currentPointer.size / 2 - 7
          const distance = Math.hypot(dx, dy)
          const scale = distance > max && distance > 0 ? max / distance : 1
          // The pointer glaze lives on the radial gradient in SVG user units:
          // one pixel in this viewBox equals one pixel of the placed wheel.
          const origin = currentPointer.size / 2
          if (typeof glaze.setAttribute === 'function') {
            glaze.setAttribute('cx', (origin + dx * scale).toFixed(1))
            glaze.setAttribute('cy', (origin + dy * scale).toFixed(1))
          }
        }

        function modalOpen() {
          try {
            // Menus can leave hidden role="menu" nodes mounted, so inspect
            // every layer instead of letting the first hidden node mask a
            // visible dialog or popup later in document order.
            for (const modal of document.querySelectorAll(MODAL_SELECTOR)) {
              const rect = modal.getBoundingClientRect()
              if (rect.width < 4 || rect.height < 4) continue
              const style = window.getComputedStyle(modal)
              if (style.visibility !== 'hidden' && style.display !== 'none') return true
            }
            return false
          } catch {
            return false
          }
        }

        /*
         * The wheel is visual-only, so the pointer events it needs are read at
         * the window; without a guard a click would reach whatever the wheel is
         * drawn over. The scrim catches the pointer while the wheel is open, and
         * this guard keeps the matching compatibility mouse events away from the
         * page as well: both the left press that happens while the right button
         * is still held, and the mouseup/click that the browser dispatches right
         * after the wheel has already closed on pointerup.
         */
        const MOUSE_GUARD_EVENTS = ['mousedown', 'mouseup', 'click', 'auxclick', 'dblclick']

        function onMouseGuard(event) {
          // Synthetic input is not part of a pointer gesture, and a keyboard
          // activation (detail 0) must keep working for click-like events.
          if (event.isTrusted === false) return
          if (event.type !== 'mousedown' && event.type !== 'mouseup' && event.detail === 0) return
          if (currentPointer.phase !== 'open' && performance.now() >= currentPointer.guardUntil) return
          if (event.cancelable) event.preventDefault()
          event.stopImmediatePropagation()
        }

        function onPointerDown(event) {
          // A fresh press starts a new gesture; stop guarding the previous one.
          if (currentPointer.phase === 'idle') currentPointer.guardUntil = 0
          if (event.button !== 2) {
            if (currentPointer.phase !== 'idle' && event.button === 0) {
              if (event.cancelable) event.preventDefault()
              event.stopPropagation()
              // The compatibility mouse events of this press follow the
              // pointerdown, so keep the page from receiving them.
              currentPointer.guardUntil = performance.now() + 500
              closeCancel()
            }
            return
          }
          if (event.pointerType === 'touch') return
          const cfg = configRef.current
          if (!cfg.trigger.enabled) return
          if (modalOpen()) return
          if (currentPointer.phase !== 'idle') resetPointer()
          currentPointer.phase = 'pending'
          currentPointer.startX = event.clientX
          currentPointer.startY = event.clientY
          currentPointer.selected = null
        }

        function onPointerMove(event) {
          const cfg = configRef.current
          if (currentPointer.phase === 'pending') {
            if ((event.buttons & 2) === 0) {
              resetPointer()
              return
            }
            const distance = Math.hypot(event.clientX - currentPointer.startX, event.clientY - currentPointer.startY)
            if (distance >= cfg.trigger.dragThreshold) {
              openAt(event, cfg)
            }
            return
          }
          if (currentPointer.phase === 'open') {
            if ((event.buttons & 2) === 0) {
              closeCancel()
              return
            }
            updateSelection(event, cfg)
            updateGlaze(event.clientX, event.clientY)
            if (event.cancelable) event.preventDefault()
            event.stopPropagation()
          }
        }

        function onPointerUp(event) {
          if (event.button !== 2) return
          if (currentPointer.phase !== 'open') {
            if (currentPointer.phase === 'pending') resetPointer()
            return
          }
          event.preventDefault()
          event.stopPropagation()
          const now = performance.now()
          currentPointer.suppressUntil = now + 500
          // Let the mouseup/click that follow this pointerup die on the guard.
          currentPointer.guardUntil = now + 500
          const index = currentPointer.selected
          const cfg = configRef.current
          const cell = typeof index === 'number' ? cfg.cells[index] : null
          resetPointer()
          if (cell && !isEmptyCell(cell)) executeCell(cell)
        }

        function onContextMenu(event) {
          const now = performance.now()
          if (currentPointer.phase === 'open' || now < currentPointer.suppressUntil) {
            event.preventDefault()
            event.stopPropagation()
            return
          }
          if (currentPointer.phase === 'pending') resetPointer()
        }

        function onKeyDown(event) {
          if (event.key !== 'Escape') return
          if (currentPointer.phase === 'idle') return
          event.preventDefault()
          event.stopPropagation()
          resetPointer()
        }

        function onBlur() {
          closeCancel()
        }

        function onVisibility() {
          if (document.visibilityState === 'hidden') closeCancel()
        }

        function onScroll() {
          if (currentPointer.phase !== 'idle') closeCancel()
        }

        function onResize() {
          if (currentPointer.phase !== 'idle') closeCancel()
        }

        function onPointerOut(event) {
          if (event.relatedTarget === null && event.pointerType !== 'touch') closeCancel()
        }

        window.addEventListener('pointerdown', onPointerDown, true)
        window.addEventListener('pointermove', onPointerMove, true)
        window.addEventListener('pointerup', onPointerUp, true)
        window.addEventListener('pointercancel', closeCancel, true)
        window.addEventListener('contextmenu', onContextMenu, true)
        window.addEventListener('keydown', onKeyDown, true)
        for (const type of MOUSE_GUARD_EVENTS) window.addEventListener(type, onMouseGuard, true)
        window.addEventListener('blur', onBlur)
        window.addEventListener('resize', onResize)
        document.addEventListener('visibilitychange', onVisibility)
        document.addEventListener('scroll', onScroll, true)
        document.addEventListener('pointerout', onPointerOut, true)
        return () => {
          resetPointer()
          window.removeEventListener('pointerdown', onPointerDown, true)
          window.removeEventListener('pointermove', onPointerMove, true)
          window.removeEventListener('pointerup', onPointerUp, true)
          window.removeEventListener('pointercancel', closeCancel, true)
          window.removeEventListener('contextmenu', onContextMenu, true)
          window.removeEventListener('keydown', onKeyDown, true)
          for (const type of MOUSE_GUARD_EVENTS) window.removeEventListener(type, onMouseGuard, true)
          window.removeEventListener('blur', onBlur)
          window.removeEventListener('resize', onResize)
          document.removeEventListener('visibilitychange', onVisibility)
          document.removeEventListener('scroll', onScroll, true)
          document.removeEventListener('pointerout', onPointerOut, true)
        }
      }, [])

      const wheelNode =
        wheel === null
          ? null
          : h(
              'div',
              {
                className: 'wm-wheel-position',
                style: {
                  // Whole-pixel placement: the SVG then rasterises on the device grid.
                  left: Math.round(wheel.center.x - wheel.size / 2) + 'px',
                  top: Math.round(wheel.center.y - wheel.size / 2) + 'px',
                  width: wheel.size + 'px',
                  height: wheel.size + 'px',
                },
              },
              h(WheelSurface, {
                size: wheel.size,
                deadZone: config.trigger.deadZone,
                cells: config.cells,
                selected: wheel.selected,
                theme,
                interactive: false,
                trackPointer: true,
                glazeRef,
              }),
            )

      const toastNode =
        toast === null
          ? null
          : h(
              'div',
              { className: 'wm-toast is-' + toast.tone, role: 'status', 'aria-live': 'polite' },
              h('span', { className: 'wm-toast-dot' }),
              h('span', { className: 'wm-toast-text' }, toast.text),
            )

      if (wheelNode === null && toastNode === null) return null
      // The full theme stage (backdrop, orbit lines, Canvas light) belongs to
      // the settings preview only. In the live overlay the user needs to keep
      // seeing the page underneath, so the scrim is a transparent pointer
      // catcher and the wheel is the only painted surface.
      return h(
        'div',
        {
          className: 'wm-wheel-layer wm-skin-' + theme,
          'data-wm-theme': theme,
        },
        wheelNode === null ? null : h('div', { className: 'wm-scrim', key: 'scrim' }),
        wheelNode,
        toastNode,
      )
    }

    /* ------------------------------------------------------------------ */
    /* Shared controls                                                    */
    /* ------------------------------------------------------------------ */

    function useElementWidth(ref) {
      const [width, setWidth] = useState(0)
      useEffect(() => {
        const element = ref.current
        if (!element) return undefined
        const observer = new ResizeObserver(entries => {
          for (const entry of entries) setWidth(entry.contentRect.width)
        })
        observer.observe(element)
        setWidth(element.getBoundingClientRect().width)
        return () => observer.disconnect()
      }, [ref])
      return width
    }

    function Switch(props) {
      return h(
        'button',
        {
          type: 'button',
          role: 'switch',
          'aria-checked': props.checked,
          'aria-label': props.label,
          className: 'wm-switch' + (props.checked ? ' is-on' : ''),
          onClick: () => props.onChange(!props.checked),
        },
        h('span', { className: 'wm-switch-track' }, h('span', { className: 'wm-switch-thumb' })),
      )
    }

    function NumberField(props) {
      const [draft, setDraft] = useState(String(props.value))
      useEffect(() => {
        setDraft(String(props.value))
      }, [props.value])
      const commit = () => {
        const parsed = Number(draft)
        if (!Number.isFinite(parsed)) {
          setDraft(String(props.value))
          return
        }
        const clamped = Math.min(props.max, Math.max(props.min, Math.round(parsed)))
        setDraft(String(clamped))
        props.onChange(clamped)
      }
      return h(
        'label',
        { className: 'wm-field' },
        h('span', { className: 'wm-field-label' }, props.label),
        h('input', {
          className: 'wm-input',
          type: 'number',
          value: draft,
          min: props.min,
          max: props.max,
          step: 1,
          onChange: event => setDraft(event.target.value),
          onBlur: commit,
          onKeyDown: event => {
            if (event.key === 'Enter') {
              event.preventDefault()
              commit()
              event.currentTarget.blur()
            }
          },
        }),
        h('span', { className: 'wm-field-hint' }, props.hint),
      )
    }

    function AppearanceControl(props) {
      const value = normalizeTheme(props.value)
      const current = THEME_BY_ID.get(value) || THEME_META[0]
      const currentName = translate(current.nameKey)
      return h(
        'div',
        { className: 'wm-appearance' },
        h(
          'div',
          { className: 'wm-theme-head' },
          h('strong', { className: 'wm-appearance-label' }, translate('settings.appearance')),
          h('span', { className: 'wm-theme-count' }, '4 STYLES'),
        ),
        h(
          'div',
          {
            className: 'wm-theme-grid',
            role: 'group',
            'aria-label': translate('settings.appearance'),
            title: translate('settings.appearanceHint'),
          },
          ...THEME_META.map(theme =>
            h(
              'button',
              {
                key: theme.id,
                type: 'button',
                className: 'wm-theme-card' + (value === theme.id ? ' is-active' : ''),
                'data-theme': theme.id,
                'aria-pressed': value === theme.id,
                onClick: () => {
                  if (value !== theme.id) props.onChange(theme.id)
                },
              },
              h('i', {
                className: 'wm-theme-swatch',
                'aria-hidden': true,
                style: {
                  '--swatch': theme.swatch,
                  '--swatch-ring': theme.swatchRing,
                },
              }),
              h('span', { className: 'wm-theme-label' }, translate(theme.nameKey)),
              h('span', { className: 'wm-theme-num', 'aria-hidden': true }, theme.number),
            ),
          ),
        ),
        h(
          'div',
          { className: 'wm-theme-note' },
          h(
            'div',
            { className: 'wm-theme-note-head' },
            h('strong', null, translate('settings.currentTheme', { name: currentName })),
            h('span', null, translate('settings.renderNotes')),
          ),
          h('p', null, translate(current.noteKey)),
        ),
      )
    }

    /* ------------------------------------------------------------------ */
    /* Configuration dialogs                                              */
    /* ------------------------------------------------------------------ */

    /*
     * A theme-native dropdown. The browser's <select> popup is drawn by the
     * platform and mixes a light list with the dark Harness text, so the menu is
     * a button plus a small listbox that follows the same tokens as the dialog.
     */
    function SelectMenu(props) {
      const options = Array.isArray(props.options) ? props.options : []
      const value = props.value
      const [open, setOpen] = useState(false)
      const [active, setActive] = useState(0)
      const rootRef = useRef(null)
      const buttonRef = useRef(null)
      const selectedIndex = Math.max(0, options.findIndex(option => option.value === value))
      const selected = options[selectedIndex] || null

      useEffect(() => {
        if (typeof props.onOpenChange !== 'function') return undefined
        props.onOpenChange(open)
        return () => {
          if (open) props.onOpenChange(false)
        }
      }, [open, props.onOpenChange])

      useEffect(() => {
        if (!open) return undefined
        const onPointerDown = event => {
          if (rootRef.current && event.target instanceof Node && !rootRef.current.contains(event.target)) {
            setOpen(false)
          }
        }
        const onKeyDown = event => {
          if (event.key !== 'Escape') return
          event.preventDefault()
          event.stopPropagation()
          setOpen(false)
          if (buttonRef.current) buttonRef.current.focus()
        }
        const onScroll = () => setOpen(false)
        document.addEventListener('pointerdown', onPointerDown, true)
        window.addEventListener('keydown', onKeyDown, true)
        document.addEventListener('scroll', onScroll, true)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          window.removeEventListener('keydown', onKeyDown, true)
          document.removeEventListener('scroll', onScroll, true)
        }
      }, [open])

      function openMenu() {
        setActive(selectedIndex)
        setOpen(true)
      }

      function choose(index) {
        const option = options[index]
        setOpen(false)
        if (option && typeof props.onChange === 'function' && option.value !== value) props.onChange(option.value)
        if (buttonRef.current) buttonRef.current.focus()
      }

      function onButtonKeyDown(event) {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault()
          if (!open) {
            openMenu()
            return
          }
          const direction = event.key === 'ArrowDown' ? 1 : -1
          setActive(current => clamp(current + direction, 0, options.length - 1))
          return
        }
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          if (!open) openMenu()
          else choose(active)
          return
        }
        if (event.key === 'Escape' && open) {
          event.preventDefault()
          setOpen(false)
        }
      }

      return h(
        'div',
        {
          className: 'wm-select-menu' + (open ? ' is-open' : ''),
          ref: rootRef,
          onBlur: event => {
            const root = rootRef.current
            if (!open || root === null) return
            if (event.relatedTarget instanceof Node && root.contains(event.relatedTarget)) return
            setOpen(false)
          },
        },
        h(
          'button',
          {
            type: 'button',
            ref: buttonRef,
            className: 'wm-select-trigger',
            role: 'combobox',
            'aria-haspopup': 'listbox',
            'aria-expanded': open,
            'aria-label': props.label,
            onClick: () => (open ? setOpen(false) : openMenu()),
            onKeyDown: onButtonKeyDown,
          },
          h('span', { className: 'wm-select-value' }, selected === null ? '' : selected.label),
          h('span', { className: 'wm-select-caret', 'aria-hidden': true }),
        ),
        open
          ? h(
              'div',
              { className: 'wm-select-popup', role: 'listbox', 'aria-label': props.label },
              options.map((option, index) =>
                h(
                  'button',
                  {
                    key: option.value,
                    type: 'button',
                    role: 'option',
                    'aria-selected': option.value === value,
                    className:
                      'wm-select-option' +
                      (option.value === value ? ' is-selected' : '') +
                      (index === active ? ' is-active' : ''),
                    onPointerEnter: () => setActive(index),
                    onClick: () => choose(index),
                  },
                  option.label,
                ),
              ),
            )
          : null,
      )
    }

    function DialogShell(props) {
      useEffect(() => {
        const onKey = event => {
          if (event.key !== 'Escape') return
          if (props.escapeDisabled) return
          event.preventDefault()
          event.stopPropagation()
          props.onClose()
        }
        window.addEventListener('keydown', onKey, true)
        return () => window.removeEventListener('keydown', onKey, true)
      }, [props.onClose, props.escapeDisabled])

      const layer = h(
        'div',
        { className: 'wm-dialog-layer' },
        h('div', { className: 'wm-dialog-scrim', onClick: props.onClose }),
        h(
          'div',
          {
            className: 'wm-dialog',
            role: 'dialog',
            'aria-modal': 'true',
            'aria-label': props.title,
          },
          h(
            'div',
            { className: 'wm-dialog-head' },
            h(
              'div',
              { className: 'wm-dialog-head-copy' },
              h('div', { className: 'wm-dialog-title' }, props.title),
              props.subtitle ? h('div', { className: 'wm-dialog-sub' }, props.subtitle) : null,
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'wm-dialog-close',
                'aria-label': translate('settings.close'),
                onClick: props.onClose,
              },
              '×',
            ),
          ),
          h('div', { className: 'wm-dialog-body' }, props.children),
          props.footer ? h('div', { className: 'wm-dialog-foot' }, props.footer) : null,
        ),
      )
      return createPortal ? createPortal(layer, document.body) : layer
    }

    function MentionInserter(props) {
      const [open, setOpen] = useState(false)
      const [query, setQuery] = useState('')
      const buttonRef = useRef(null)
      const searchRef = useRef(null)
      const state = props.pluginsState || { status: 'idle', items: [], error: null }
      const items = Array.isArray(state.items) ? state.items : []
      const needle = query.trim().toLowerCase()
      const filtered = needle === ''
        ? items
        : items.filter(plugin => [plugin.title, plugin.id, plugin.description].some(value =>
            typeof value === 'string' && value.toLowerCase().includes(needle)))

      useEffect(() => {
        if (typeof props.onOpenChange !== 'function') return undefined
        props.onOpenChange(open)
        return () => {
          if (open) props.onOpenChange(false)
        }
      }, [open, props.onOpenChange])

      useEffect(() => {
        if (!open) return undefined
        if (searchRef.current) searchRef.current.focus()
        const onKey = event => {
          if (event.key !== 'Escape') return
          event.preventDefault()
          event.stopPropagation()
          setOpen(false)
          if (buttonRef.current) buttonRef.current.focus()
        }
        window.addEventListener('keydown', onKey, true)
        return () => window.removeEventListener('keydown', onKey, true)
      }, [open])

      function choose(plugin) {
        if (typeof props.onInsert === 'function') props.onInsert(plugin)
        setOpen(false)
        setQuery('')
      }

      let panel = null
      if (open) {
        if (state.status === 'loading' || state.status === 'idle') {
          panel = h('div', { className: 'wm-note' }, translate('settings.pluginRefLoading'))
        } else if (state.status === 'error') {
          panel = h('div', { className: 'wm-note is-error' }, translate('settings.pluginRefError', { error: state.error || '?' }))
        } else if (state.status === 'unsupported') {
          panel = h('div', { className: 'wm-note is-warn' }, translate('settings.pluginRefUnsupported'))
        } else if (items.length === 0) {
          panel = h('div', { className: 'wm-note' }, translate('settings.commandMentionEmpty'))
        } else {
          panel = h(
            'div',
            { className: 'wm-mention-panel' },
            h('input', {
              ref: searchRef,
              className: 'wm-input',
              type: 'search',
              value: query,
              placeholder: translate('settings.commandMentionSearch'),
              'aria-label': translate('settings.commandMentionSearch'),
              onChange: event => setQuery(event.target.value),
            }),
            filtered.length === 0
              ? h('div', { className: 'wm-note' }, translate('settings.commandMentionEmpty'))
              : h(
                  'div',
                  { className: 'wm-list', role: 'listbox', 'aria-label': translate('settings.pluginRefList') },
                  filtered.map(plugin =>
                    h(
                      'button',
                      {
                        key: plugin.id,
                        type: 'button',
                        role: 'option',
                        className: 'wm-row',
                        onClick: () => choose(plugin),
                      },
                      h('span', { className: 'wm-row-name' }, plugin.title || plugin.id, h('span', { className: 'wm-code' }, plugin.id)),
                      plugin.description ? h('span', { className: 'wm-row-desc' }, plugin.description) : null,
                    ),
                  ),
                ),
          )
        }
      }

      return h(
        'div',
        { className: 'wm-mention-insert' },
        h(
          'button',
          {
            ref: buttonRef,
            type: 'button',
            className: 'wm-btn wm-btn-ghost wm-mention-button',
            'aria-expanded': open,
            onClick: () => setOpen(current => !current),
          },
          props.label,
        ),
        panel,
        props.note ? h('span', { className: 'wm-field-hint' }, props.note) : null,
      )
    }

    function CellConfigDialog(props) {
      const { index, cell, panelsState, commandsState, onClose, onSave } = props
      /*
       * The card grid selects a category. The command, switch, shortcut, and
       * window cards each hold several stored cell types; the dropdown in the
       * body selects which stored type the cell saves.
       */
      const [type, setType] = useState(cellCategory(cell.type))
      const [commandMode, setCommandMode] = useState(
        cell.type === 'pluginRef' ? 'pluginRef' : cell.type === 'custom' ? 'custom' : 'command',
      )
      const [switchMode, setSwitchMode] = useState(cell.type === 'mode' ? 'mode' : 'permission')
      const [shortcutMode, setShortcutMode] = useState(cell.type === 'shortcut' ? 'shortcut' : 'dshShortcut')
      const [windowMode, setWindowMode] = useState(cell.type === 'windowMaximize' ? 'windowMaximize' : 'windowMinimize')
      const [presetId, setPresetId] = useState(cell.type === 'permission' ? cell.id : '')
      const [modeId, setModeId] = useState(cell.type === 'mode' ? cell.id : '')
      const [pluginId, setPluginId] = useState(cell.type === 'pluginRef' ? cell.id : '')
      const [pluginQuery, setPluginQuery] = useState('')
      const [selectMenuOpen, setSelectMenuOpen] = useState(false)
      const [mentionMenuOpen, setMentionMenuOpen] = useState(false)
      const [label, setLabel] = useState(typeof cell.label === 'string' ? cell.label : '')
      const [commandId, setCommandId] = useState(cell.type === 'command' ? cell.id : '')
      const [args, setArgs] = useState(cell.type === 'command' ? cell.args || '' : '')
      const [panelId, setPanelId] = useState(cell.type === 'panel' ? cell.id : '')
      const [dshShortcutId, setDshShortcutId] = useState(cell.type === 'dshShortcut' ? cell.id : '')
      const [shortcutQuery, setShortcutQuery] = useState('')
      const [keys, setKeys] = useState(cell.type === 'shortcut' ? normalizeShortcut(cell.keys) : null)
      const [text, setText] = useState(cell.type === 'custom' ? cell.text || '' : '')
      const [query, setQuery] = useState('')
      const [recording, setRecording] = useState(false)
      const [recordError, setRecordError] = useState('')
      useStore(runtime.shortcutCatalog)
      useStore(runtime.permissionCatalog)
      useStore(runtime.permissionCurrent)
      useStore(runtime.modeCatalog)
      useStore(runtime.modeCurrent)
      useStore(runtime.plugins)

      const shortcutCatalog = runtime.shortcutCatalog.get()
      const shortcutRows = Array.isArray(shortcutCatalog) ? shortcutCatalog : []
      const permissionCatalog = runtime.permissionCatalog.get()
      const permissionCurrent = runtime.permissionCurrent.get()
      const modeCatalog = runtime.modeCatalog.get()
      const modeCurrent = runtime.modeCurrent.get()
      const pluginsCatalog = runtime.plugins.get()
      const selectedDshShortcut = shortcutRows.find(entry => entry && entry.id === dshShortcutId)
      const filteredShortcuts = shortcutRows.filter(entry => {
        if (shortcutQuery.trim() === '') return true
        return shortcutSearchText(entry).includes(shortcutQuery.trim().toLowerCase())
      })
      const selectedCommand = commandsState.items.find(command => command.name === commandId)
      const selectedPanel = panelsState.items.find(panel => panel.id === panelId)
      const selectedPreset = permissionCatalog.items.find(option => option.value === presetId)
      const selectedMode = modeCatalog.items.find(option => option.id === modeId)
      const visibleModes = modeCatalog.items.filter(option => modeOffered(option))
      const selectedPlugin = pluginsCatalog.items.find(plugin => plugin.id === pluginId)
      const pluginNeedle = pluginQuery.trim().toLowerCase()
      const filteredPlugins = pluginNeedle === ''
        ? pluginsCatalog.items
        : pluginsCatalog.items.filter(plugin => [plugin.title, plugin.id, plugin.description].some(value =>
            typeof value === 'string' && value.toLowerCase().includes(pluginNeedle)))
      const filteredCommands = commandsState.items.filter(command => {
        if (query.trim() === '') return true
        const needle = query.trim().toLowerCase()
        return commandSearchText(command).includes(needle)
      })
      const inner = index < INNER_COUNT
      const localIndex = inner ? index + 1 : index - INNER_COUNT + 1

      useEffect(() => {
        // The dialog presents these catalogs; re-read them on open instead of
        // showing a snapshot that may predate a plugin install or a settings
        // change.
        void ensurePermissionCatalog(true)
        void ensureModeCatalog(true)
        void ensurePlugins(true)
        if (runtime.sessionId) void ensureCommands(runtime.sessionId, true)
      }, [])

      useEffect(() => {
        if (type !== 'quickSwitch' || switchMode !== 'permission' || presetId !== '') return
        const state = runtime.permissionCatalog.get()
        if (state.items.length === 0) return
        const preferred = state.items.find(item => item.value === runtime.permissionCurrent.get()) || state.items[0]
        if (preferred && preferred.value !== presetId) setPresetId(preferred.value)
      }, [type, switchMode, presetId, permissionCatalog.status, permissionCatalog.items.length, permissionCurrent])

      useEffect(() => {
        if (type !== 'quickSwitch' || switchMode !== 'mode' || modeId !== '') return
        const state = runtime.modeCatalog.get()
        const items = state.items.filter(option => modeOffered(option))
        if (items.length === 0) return
        const current = runtime.modeCurrent.get()
        const preferred = items.find(item => item.id === current.value) || items[0]
        if (preferred && preferred.id !== modeId) setModeId(preferred.id)
      }, [type, switchMode, modeId, modeCatalog.status, modeCatalog.items.length, modeCurrent])

      useEffect(() => {
        if (type !== 'quickCommand' || commandMode !== 'pluginRef' || pluginId !== '') return
        const state = runtime.plugins.get()
        if (state.items.length === 0) return
        setPluginId(state.items[0].id)
      }, [type, commandMode, pluginId, pluginsCatalog.status, pluginsCatalog.items.length])

      useEffect(() => {
        if (type !== 'quickCommand' || commandMode !== 'command' || commandId !== '') return
        if (commandsState.items.length === 0) return
        setCommandId(commandsState.items[0].name)
      }, [type, commandMode, commandId, commandsState.status, commandsState.items.length])

      useEffect(() => {
        if (!recording) return undefined
        const service = shortcutService()
        try {
          const pending = service && typeof service.recording === 'function' ? service.recording(true) : null
          if (pending && typeof pending.catch === 'function') pending.catch(() => {})
        } catch {
          // Recording still works through the DOM listener when the native bridge is absent.
        }
        reportDiag('record', { phase: 'start' })
        const onKey = event => {
          event.preventDefault()
          event.stopPropagation()
          if (event.key === 'Escape') {
            setRecording(false)
            return
          }
          if (event.key === 'Control' || event.key === 'Shift' || event.key === 'Alt' || event.key === 'Meta') return
          const next = normalizeShortcut({
            code: event.code,
            key: event.key,
            ctrl: event.ctrlKey,
            alt: event.altKey,
            shift: event.shiftKey,
            meta: event.metaKey,
          })
          if (next === null) return
          const hasModifier = next.ctrl || next.alt || next.shift || next.meta
          const isFunctionKey = /^F\d{1,2}$/u.test(next.key)
          if (!hasModifier && !isFunctionKey) {
            setRecordError(translate('settings.shortcutInvalid'))
            return
          }
          setRecordError('')
          setKeys(next)
          setRecording(false)
        }
        window.addEventListener('keydown', onKey, true)
        return () => {
          window.removeEventListener('keydown', onKey, true)
          reportDiag('record', { phase: 'stop' })
          try {
            const pending = service && typeof service.recording === 'function' ? service.recording(false) : null
            if (pending && typeof pending.catch === 'function') pending.catch(() => {})
          } catch {
            // The owning window may already be gone.
          }
        }
      }, [recording])

      function pickType(next) {
        setType(next)
        if (next !== 'shortcut') setRecording(false)
        if (next === 'panel' && panelId === '' && panelsState.items.length > 0) {
          setPanelId(panelsState.items[0].id)
        }
      }

      function renderModeRow(label, value, options, onChange) {
        return h(
          'div',
          { className: 'wm-mode-row' },
          h('span', { className: 'wm-mode-label' }, label),
          h(SelectMenu, {
            label,
            value,
            options,
            onChange,
            onOpenChange: setSelectMenuOpen,
          }),
        )
      }

      const canSave =
        type === 'empty' ||
        type === 'window' ||
        (type === 'quickCommand' &&
          (commandMode === 'command'
            ? commandId.trim() !== ''
            : commandMode === 'pluginRef'
              ? PLUGIN_PACKAGE.test(pluginId.trim())
              : text.trim() !== '')) ||
        (type === 'panel' && panelId.trim() !== '') ||
        (type === 'quickSwitch' &&
          (switchMode === 'permission' ? presetId.trim() !== '' : modeId.trim() !== '')) ||
        (type === 'shortcut' &&
          (shortcutMode === 'shortcut' ? keys !== null : dshShortcutId.trim() !== ''))

      function save() {
        if (!canSave) return
        const customLabel = label.trim()
        let next
        if (type === 'empty') next = emptyCell()
        else if (type === 'quickCommand') {
          next = commandMode === 'command'
            ? { type: 'command', id: commandId.trim(), args, label: customLabel }
            : commandMode === 'pluginRef'
              ? { type: 'pluginRef', id: pluginId.trim(), label: customLabel }
              : { type: 'custom', text, label: customLabel }
        }
        else if (type === 'panel') next = { type: 'panel', id: panelId.trim(), args: '', label: customLabel }
        else if (type === 'quickSwitch') {
          next = switchMode === 'permission'
            ? { type: 'permission', id: presetId.trim(), label: customLabel }
            : { type: 'mode', id: modeId.trim(), label: customLabel }
        }
        else if (type === 'window') next = { type: windowMode, label: customLabel }
        else if (type === 'shortcut') {
          next = shortcutMode === 'shortcut'
            ? { type: 'shortcut', keys, label: customLabel }
            : { type: 'dshShortcut', id: dshShortcutId.trim(), label: customLabel }
        } else next = emptyCell()
        onSave(next)
      }

      const typeOptions = [
        { value: 'quickCommand', label: translate('settings.quickCommandType') },
        { value: 'panel', label: translate('settings.panelType') },
        { value: 'quickSwitch', label: translate('settings.quickSwitchType') },
        { value: 'window', label: translate('settings.typeWindowGroup') },
        { value: 'shortcut', label: translate('settings.typeShortcutGroup') },
        { value: 'empty', label: translate('settings.emptyType') },
      ]

      const commandModeRow = renderModeRow(
        translate('settings.commandModeLabel'),
        commandMode,
        [
          { value: 'command', label: translate('settings.commandType') },
          { value: 'pluginRef', label: translate('settings.pluginRefType') },
          { value: 'custom', label: translate('settings.typeCustom') },
        ],
        setCommandMode,
      )
      const switchModeRow = renderModeRow(
        translate('settings.switchModeLabel'),
        switchMode,
        [
          { value: 'permission', label: translate('settings.permissionType') },
          { value: 'mode', label: translate('settings.modeType') },
        ],
        setSwitchMode,
      )

      let body = null
      if (type === 'quickCommand' && commandMode === 'command') {
        body = h(
          'div',
          { className: 'wm-dialog-stack' },
          commandModeRow,
          h('div', { className: 'wm-dialog-section-title' }, translate('settings.commandList')),
          commandsState.status === 'loading'
            ? h('div', { className: 'wm-note' }, translate('settings.commandLoading'))
            : commandsState.status === 'error'
              ? h('div', { className: 'wm-note is-error' }, translate('settings.commandError', { error: commandsState.error }))
              : !runtime.sessionId
                ? h('div', { className: 'wm-note' }, translate('settings.commandNeedSession'))
                : commandsState.items.length === 0
                  ? h('div', { className: 'wm-note' }, translate('settings.commandEmpty'))
                  : h(
                      'div',
                      { className: 'wm-dialog-picker' },
                      h('input', {
                        className: 'wm-input',
                        type: 'search',
                        value: query,
                        placeholder: translate('settings.commandSearch'),
                        onChange: event => setQuery(event.target.value),
                      }),
                      commandId !== '' && selectedCommand === undefined
                        ? h('div', { className: 'wm-note is-warn' }, translate('settings.commandUnavailable'))
                        : null,
                      h(
                        'div',
                        { className: 'wm-list', role: 'listbox', 'aria-label': translate('settings.commandList') },
                        filteredCommands.map(command => {
                          const face = commandFace(command)
                          const description = face.description || command.description
                          return h(
                            'button',
                            {
                              key: command.name,
                              type: 'button',
                              role: 'option',
                              'aria-selected': commandId === command.name,
                              className: 'wm-row' + (commandId === command.name ? ' is-active' : ''),
                              onClick: () => setCommandId(command.name),
                            },
                            h(
                              'span',
                              { className: 'wm-row-name' },
                              face.builtinKey !== undefined
                                ? h('span', { className: 'wm-row-title' }, face.label)
                                : h('span', { className: 'wm-code' }, '/' + face.token),
                              face.builtinKey !== undefined
                                ? h('span', { className: 'wm-code' }, '/' + face.token)
                                : null,
                              command.input ? h('span', { className: 'wm-tag' }, command.input.hint || 'input') : null,
                            ),
                            description ? h('span', { className: 'wm-row-desc' }, description) : null,
                          )
                        }),
                        filteredCommands.length === 0
                          ? h('div', { className: 'wm-empty' }, translate('settings.commandEmpty'))
                          : null,
                      ),
                    ),
          h(
            'label',
            { className: 'wm-field' },
            h('span', { className: 'wm-field-label' }, translate('settings.arguments')),
            h('input', {
              className: 'wm-input',
              type: 'text',
              value: args,
              placeholder: selectedCommand && selectedCommand.input
                ? selectedCommand.input.hint
                : translate('settings.argumentsHint'),
              onChange: event => setArgs(event.target.value),
            }),
            h('span', { className: 'wm-field-hint' }, translate('settings.commandsAllFill')),
          ),
          h(MentionInserter, {
            pluginsState: pluginsCatalog,
            label: translate('settings.commandMentionButton'),
            onInsert: plugin => setArgs(current => appendMentionText(current, pluginMentionText(plugin))),
            onOpenChange: setMentionMenuOpen,
            note: translate('settings.commandMentionNote'),
          }),
        )
      } else if (type === 'panel') {
        body = h(
          'div',
          { className: 'wm-dialog-stack' },
          h('div', { className: 'wm-dialog-section-title' }, translate('settings.panelList')),
          panelsState.status === 'loading'
            ? h('div', { className: 'wm-note' }, translate('settings.panelLoading'))
            : panelsState.status === 'error'
              ? h('div', { className: 'wm-note is-error' }, translate('settings.panelError', { error: panelsState.error }))
              : panelsState.items.length === 0
                ? h('div', { className: 'wm-note' }, translate('settings.panelEmpty'))
                : h(
                    'div',
                    { className: 'wm-list', role: 'listbox', 'aria-label': translate('settings.panelList') },
                    panelsState.items.map(panel =>
                      h(
                        'button',
                        {
                          key: panel.id,
                          type: 'button',
                          role: 'option',
                          'aria-selected': panelId === panel.id,
                          className: 'wm-row' + (panelId === panel.id ? ' is-active' : ''),
                          onClick: () => setPanelId(panel.id),
                        },
                        h('span', { className: 'wm-row-name' }, panel.label),
                        h('span', { className: 'wm-row-desc' }, panel.id),
                      ),
                    ),
                  ),
          h(
            'label',
            { className: 'wm-field' },
            h('span', { className: 'wm-field-label' }, translate('settings.panelManual')),
            h('input', {
              className: 'wm-input',
              type: 'text',
              value: panelId,
              placeholder: 'image-workbench',
              spellCheck: false,
              autoComplete: 'off',
              onChange: event => setPanelId(event.target.value),
            }),
            h('span', { className: 'wm-field-hint' }, translate('settings.panelManualHint')),
          ),
        )
      } else if (type === 'quickCommand' && commandMode === 'pluginRef') {
        const pluginState = pluginsCatalog
        const selectedPluginKnown = selectedPlugin !== undefined
        const invalidPluginId = pluginId.trim() !== '' && !PLUGIN_PACKAGE.test(pluginId.trim())
        body = h(
          'div',
          { className: 'wm-dialog-stack' },
          commandModeRow,
          h('div', { className: 'wm-dialog-section-title' }, translate('settings.pluginRefList')),
          pluginState.status === 'loading' || pluginState.status === 'idle'
            ? h('div', { className: 'wm-note' }, translate('settings.pluginRefLoading'))
            : pluginState.status === 'error'
              ? h('div', { className: 'wm-note is-error' }, translate('settings.pluginRefError', { error: pluginState.error || '?' }))
              : pluginState.status === 'unsupported'
                ? h('div', { className: 'wm-note is-warn' }, translate('settings.pluginRefUnsupported'))
                : pluginState.items.length === 0
                  ? h('div', { className: 'wm-note' }, translate('settings.pluginRefEmpty'))
                  : h(
                      'div',
                      { className: 'wm-dialog-picker' },
                      h('input', {
                        className: 'wm-input',
                        type: 'search',
                        value: pluginQuery,
                        placeholder: translate('settings.pluginRefSearch'),
                        'aria-label': translate('settings.pluginRefSearch'),
                        onChange: event => setPluginQuery(event.target.value),
                      }),
                      pluginState.status === 'ready' && pluginId !== '' && !selectedPluginKnown
                        ? h('div', { className: 'wm-note is-warn' }, translate('settings.pluginRefUnavailable'))
                        : null,
                      h(
                        'div',
                        { className: 'wm-list', role: 'listbox', 'aria-label': translate('settings.pluginRefList') },
                        filteredPlugins.map(plugin =>
                          h(
                            'button',
                            {
                              key: plugin.id,
                              type: 'button',
                              role: 'option',
                              'aria-selected': pluginId === plugin.id,
                              className: 'wm-row' + (pluginId === plugin.id ? ' is-active' : ''),
                              onClick: () => setPluginId(plugin.id),
                            },
                            h(
                              'span',
                              { className: 'wm-row-name' },
                              plugin.title || plugin.id,
                              h('span', { className: 'wm-code' }, plugin.id),
                            ),
                            plugin.description ? h('span', { className: 'wm-row-desc' }, plugin.description) : null,
                          ),
                        ),
                        filteredPlugins.length === 0
                          ? h('div', { className: 'wm-empty' }, translate('settings.pluginRefEmpty'))
                          : null,
                      ),
                    ),
          h(
            'label',
            { className: 'wm-field' },
            h('span', { className: 'wm-field-label' }, translate('settings.pluginRefManual')),
            h('input', {
              className: 'wm-input',
              type: 'text',
              value: pluginId,
              placeholder: 'dsh-wheel-menu',
              spellCheck: false,
              autoComplete: 'off',
              onChange: event => setPluginId(event.target.value),
            }),
            h(
              'span',
              { className: 'wm-field-hint' + (invalidPluginId ? ' is-error' : '') },
              invalidPluginId ? translate('settings.pluginRefInvalid') : translate('settings.pluginRefManualHint'),
            ),
          ),
          h('div', { className: 'wm-note' }, translate('settings.pluginRefNote')),
        )
      } else if (type === 'quickSwitch' && switchMode === 'permission') {
        const catalog = permissionCatalog
        body = h(
          'div',
          { className: 'wm-dialog-stack' },
          switchModeRow,
          h('div', { className: 'wm-dialog-section-title' }, translate('settings.permissionList')),
          catalog.status === 'loading' || catalog.status === 'idle'
            ? h('div', { className: 'wm-note' }, translate('settings.permissionLoading'))
            : catalog.status === 'error'
              ? h('div', { className: 'wm-note is-error' }, translate('settings.permissionError', { error: catalog.error || '?' }))
              : catalog.status === 'unsupported'
                ? h('div', { className: 'wm-note is-warn' }, translate('settings.permissionEmpty'))
                : catalog.items.length === 0
                  ? h('div', { className: 'wm-note' }, translate('settings.permissionEmpty'))
                  : h(
                      'div',
                      { className: 'wm-list', role: 'listbox', 'aria-label': translate('settings.permissionList') },
                      catalog.items.map(option =>
                        h(
                          'button',
                          {
                            key: option.value,
                            type: 'button',
                            role: 'option',
                            'aria-selected': presetId === option.value,
                            className: 'wm-row' + (presetId === option.value ? ' is-active' : ''),
                            onClick: () => setPresetId(option.value),
                          },
                          h(
                            'span',
                            { className: 'wm-row-name' },
                            permissionLabel(option.value, option.name),
                            option.value === permissionCurrent
                              ? h('span', { className: 'wm-tag' }, translate('settings.permissionCurrentShort'))
                              : null,
                            option.value === 'auto' ? h('span', { className: 'wm-tag' }, 'EXP') : null,
                          ),
                          permissionDescription(option)
                            ? h('span', { className: 'wm-row-desc' }, permissionDescription(option))
                            : null,
                        ),
                      ),
                    ),
          presetId !== '' && catalog.status === 'ready' && selectedPreset === undefined
            ? h('div', { className: 'wm-note is-warn' }, translate('settings.permissionUnavailable'))
            : null,
          !runtime.sessionId
            ? h('div', { className: 'wm-note' }, translate('settings.permissionNeedSession'))
            : permissionCurrent === null
              ? h('div', { className: 'wm-note' }, translate('settings.permissionCurrentUnknown'))
              : h('div', { className: 'wm-note' },
                  translate('settings.permissionCurrent', { name: permissionCurrentLabel(permissionCurrent) })),
          h('div', { className: 'wm-note is-warn' }, translate('settings.permissionDangerNote')),
          h('div', { className: 'wm-note' }, translate('settings.permissionNote')),
        )
      } else if (type === 'quickSwitch' && switchMode === 'mode') {
        const catalog = modeCatalog
        body = h(
          'div',
          { className: 'wm-dialog-stack' },
          switchModeRow,
          h('div', { className: 'wm-dialog-section-title' }, translate('settings.modeList')),
          catalog.status === 'loading' || catalog.status === 'idle'
            ? h('div', { className: 'wm-note' }, translate('settings.modeLoading'))
            : catalog.status === 'error'
              ? h('div', { className: 'wm-note is-error' }, translate('settings.modeError', { error: catalog.error || '?' }))
              : catalog.status === 'unsupported'
                ? h('div', { className: 'wm-note is-warn' }, translate('settings.modeEmpty'))
                : visibleModes.length === 0
                  ? h('div', { className: 'wm-note' }, translate('settings.modeEmpty'))
                  : h(
                      'div',
                      { className: 'wm-list', role: 'listbox', 'aria-label': translate('settings.modeList') },
                      visibleModes.map(option =>
                        h(
                          'button',
                          {
                            key: option.id,
                            type: 'button',
                            role: 'option',
                            'aria-selected': modeId === option.id,
                            className: 'wm-row' + (modeId === option.id ? ' is-active' : ''),
                            onClick: () => setModeId(option.id),
                          },
                          h(
                            'span',
                            { className: 'wm-row-name' },
                            modeOptionName(option),
                            option.id === modeCurrent.value
                              ? h('span', { className: 'wm-tag' }, translate('settings.modeCurrentShort'))
                              : null,
                          ),
                          modeDescription(option)
                            ? h('span', { className: 'wm-row-desc' }, modeDescription(option))
                            : null,
                        ),
                      ),
                    ),
          modeId !== '' && catalog.status === 'ready' && selectedMode === undefined
            ? h('div', { className: 'wm-note is-warn' }, translate('settings.modeUnavailable'))
            : null,
          !runtime.sessionId
            ? h('div', { className: 'wm-note' }, translate('settings.modeNeedSession'))
            : modeCurrent.value === null
              ? h('div', { className: 'wm-note' }, translate('settings.modeCurrentUnknown'))
              : h('div', { className: 'wm-note' },
                  translate('settings.modeCurrent', { name: modeLabelForId(modeCurrent.value) })),
          modeCurrent.selectable === false
            ? h('div', { className: 'wm-note is-warn' }, translate('settings.modeLockedNote'))
            : null,
          h('div', { className: 'wm-note' }, translate('settings.modeNote')),
        )
      } else if (type === 'window') {
        body = h(
          'div',
          { className: 'wm-dialog-stack' },
          renderModeRow(
            translate('settings.windowModeLabel'),
            windowMode,
            [
              { value: 'windowMinimize', label: translate('settings.typeWindowMinimize') },
              { value: 'windowMaximize', label: translate('settings.typeWindowMaximize') },
            ],
            setWindowMode,
          ),
          h('div', { className: 'wm-note' }, translate('settings.windowNote')),
        )
      } else if (type === 'shortcut') {
        const modeRow = renderModeRow(
          translate('settings.shortcutModeLabel'),
          shortcutMode,
          [
            { value: 'dshShortcut', label: translate('settings.typeDshShortcut') },
            { value: 'shortcut', label: translate('settings.typeShortcut') },
          ],
          value => {
            setShortcutMode(value)
            if (value !== 'shortcut') setRecording(false)
          },
        )
        const dshBody = h(
          'div',
          { className: 'wm-dialog-stack' },
          modeRow,
          h('div', { className: 'wm-dialog-section-title' }, translate('settings.shortcutList')),
          h('div', { className: 'wm-note' }, translate('settings.shortcutIntro')),
          shortcutRows.length === 0
            ? h('div', { className: 'wm-note is-warn' }, translate('settings.shortcutEmpty'))
            : h(
                'div',
                { className: 'wm-dialog-picker' },
                h('input', {
                  className: 'wm-input',
                  type: 'search',
                  value: shortcutQuery,
                  placeholder: translate('settings.shortcutSearch'),
                  onChange: event => setShortcutQuery(event.target.value),
                }),
                dshShortcutId !== '' && selectedDshShortcut === undefined
                  ? h('div', { className: 'wm-note is-warn' }, translate('settings.shortcutUnavailable'))
                  : null,
                h(
                  'div',
                  { className: 'wm-list', role: 'listbox', 'aria-label': translate('settings.shortcutList') },
                  filteredShortcuts.map(entry =>
                    h(
                      'button',
                      {
                        key: entry.id,
                        type: 'button',
                        role: 'option',
                        'aria-selected': dshShortcutId === entry.id,
                        className: 'wm-row' + (dshShortcutId === entry.id ? ' is-active' : ''),
                        onClick: () => setDshShortcutId(entry.id),
                      },
                      h(
                        'span',
                        { className: 'wm-row-name' },
                        entry.label || entry.id,
                        h('span', { className: 'wm-tag' }, shortcutKeyText(entry) || translate('settings.shortcutNone')),
                      ),
                      h('span', { className: 'wm-row-desc' }, entry.id),
                    ),
                  ),
                  filteredShortcuts.length === 0
                    ? h('div', { className: 'wm-empty' }, translate('settings.shortcutEmpty'))
                    : null,
                ),
              ),
        )
        const customBody = h(
          'div',
          { className: 'wm-dialog-stack' },
          modeRow,
          h(
            'div',
            { className: 'wm-record-box' + (recording ? ' is-recording' : '') },
            h(
              'button',
              {
                type: 'button',
                className: 'wm-record-value',
                disabled: recording,
                onClick: () => {
                  if (recording) return
                  setRecordError('')
                  setRecording(true)
                },
              },
              recording
                ? h('span', { className: 'wm-record-placeholder' }, translate('settings.shortcutRecording'))
                : keys
                  ? h('code', { className: 'wm-kbd' }, formatShortcut(keys))
                  : h('span', { className: 'wm-record-placeholder' }, translate('settings.shortcutRecordIdle')),
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'wm-btn' + (recording ? ' wm-btn-danger' : ''),
                onClick: () => {
                  if (recording) {
                    setRecording(false)
                    return
                  }
                  setRecordError('')
                  setRecording(true)
                },
              },
              recording
                ? translate('settings.shortcutStop')
                : keys
                  ? translate('settings.shortcutRerecord')
                  : translate('settings.shortcutRecord'),
            ),
            keys
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'wm-btn wm-btn-ghost',
                    onClick: () => {
                      setKeys(null)
                      setRecordError('')
                    },
                  },
                  translate('settings.shortcutClear'),
                )
              : null,
          ),
          recordError ? h('div', { className: 'wm-note is-error' }, recordError) : null,
          h('div', { className: 'wm-note is-warn' }, translate('settings.shortcutDanger')),
          h('div', { className: 'wm-note' }, translate('settings.shortcutCustomNote')),
          h('div', { className: 'wm-note' }, translate('settings.shortcutNote')),
        )
        body = shortcutMode === 'shortcut' ? customBody : dshBody
      } else if (type === 'quickCommand' && commandMode === 'custom') {
        body = h(
          'div',
          { className: 'wm-dialog-stack' },
          commandModeRow,
          h(
            'label',
            { className: 'wm-field' },
            h('span', { className: 'wm-field-label' }, translate('settings.customLabel')),
            h('textarea', {
              className: 'wm-input wm-textarea',
              value: text,
              rows: 6,
              placeholder: translate('settings.customPlaceholder'),
              onChange: event => setText(event.target.value),
            }),
          ),
          h(MentionInserter, {
            pluginsState: pluginsCatalog,
            label: translate('settings.commandMentionButton'),
            onInsert: plugin => setText(current => appendMentionText(current, pluginMentionText(plugin))),
            onOpenChange: setMentionMenuOpen,
            note: translate('settings.commandMentionNote'),
          }),
          h('div', { className: 'wm-note' }, translate('settings.customNote')),
        )
      } else {
        body = h('div', { className: 'wm-note' }, translate('settings.emptyHelp'))
      }

      return h(
        DialogShell,
        {
          title: translate('settings.dialogTitle', { n: index + 1 }),
          subtitle: inner
            ? translate('settings.dialogSubtitleInner', { n: localIndex })
            : translate('settings.dialogSubtitleOuter', { n: localIndex }),
          onClose,
          escapeDisabled: recording || selectMenuOpen || mentionMenuOpen,
          footer: [
            h('button', { key: 'cancel', type: 'button', className: 'wm-btn', onClick: onClose }, translate('settings.cancel')),
            h(
              'button',
              { key: 'save', type: 'button', className: 'wm-btn wm-btn-primary', disabled: !canSave, onClick: save },
              translate('settings.save'),
            ),
          ],
        },
        // An empty cell stores no name; hide the field instead of silently
        // discarding whatever the user typed here.
        type === 'empty' ? null : h(
          'label',
          { className: 'wm-name-row' },
          h('span', { className: 'wm-name-label' }, translate('settings.customName')),
          h('input', {
            className: 'wm-input',
            type: 'text',
            value: label,
            maxLength: 80,
            placeholder: translate('settings.cellNamePlaceholder'),
            onChange: event => setLabel(event.target.value),
          }),
        ),
        h(
          'div',
          { className: 'wm-type-grid', role: 'group', 'aria-label': translate('settings.chooseType') },
          typeOptions.map(option =>
            h(
              'button',
              {
                key: option.value,
                type: 'button',
                'aria-pressed': type === option.value,
                className: 'wm-type-card' + (type === option.value ? ' is-active' : ''),
                onClick: () => pickType(option.value),
              },
              h('span', { className: 'wm-type-card-title' }, option.label),
            ),
          ),
        ),
        body,
      )
    }

    function TriggerConfigDialog(props) {
      const { config, onClose } = props
      const updateTrigger = patch =>
        updateConfig(current => ({ ...current, trigger: { ...current.trigger, ...patch } }))
      return h(
        DialogShell,
        {
          title: translate('settings.triggerDialogTitle'),
          subtitle: translate('settings.triggerDialogSubtitle'),
          onClose,
          footer: h(
            'button',
            { type: 'button', className: 'wm-btn wm-btn-primary', onClick: onClose },
            translate('settings.close'),
          ),
        },
        h(
          'div',
          { className: 'wm-dialog-stack' },
          h(
            'div',
            { className: 'wm-switch-row' },
            h('span', { className: 'wm-switch-label' }, translate('settings.triggerEnabled')),
            h(Switch, {
              label: translate('settings.triggerEnabled'),
              checked: config.trigger.enabled,
              onChange: value => updateTrigger({ enabled: value }),
            }),
          ),
          h(
            'div',
            { className: 'wm-number-grid' },
            h(NumberField, {
              label: translate('settings.dragDistance'),
              hint: translate('settings.dragDistanceHint'),
              value: config.trigger.dragThreshold,
              min: 3,
              max: 40,
              onChange: value => updateTrigger({ dragThreshold: clamp(Math.round(numberOr(value, config.trigger.dragThreshold)), 3, 40) }),
            }),
            h(NumberField, {
              label: translate('settings.deadZone'),
              hint: translate('settings.deadZoneHint'),
              value: config.trigger.deadZone,
              min: 36,
              max: 110,
              onChange: value => updateTrigger({ deadZone: clamp(Math.round(numberOr(value, config.trigger.deadZone)), 36, 110) }),
            }),
            h(NumberField, {
              label: translate('settings.wheelSize'),
              hint: translate('settings.wheelSizeHint'),
              value: config.trigger.size,
              min: 280,
              max: 560,
              onChange: value => updateTrigger({ size: clamp(Math.round(numberOr(value, config.trigger.size)), 280, 560) }),
            }),
          ),
          h(
            'div',
            { className: 'wm-actions' },
            h(
              'button',
              {
                type: 'button',
                className: 'wm-btn',
                onClick: () => updateTrigger({ ...DEFAULT_TRIGGER }),
              },
              translate('settings.resetTrigger'),
            ),
            h('span', { className: 'wm-field-hint' }, translate('settings.triggerEnabledHint')),
          ),
        ),
      )
    }

    function WheelConfigPage(props) {
      const config = useStore(runtime.config)
      const saveState = useStore(runtime.save)
      const sourceState = useStore(runtime.source)
      const panelsState = useStore(runtime.panels)
      const commandsState = useStore(runtime.commands)
      useStore(runtime.permissionCatalog)
      useStore(runtime.permissionCurrent)
      useStore(runtime.modeCatalog)
      useStore(runtime.modeCurrent)
      useStore(runtime.plugins)
      useStore(runtime.localeTick)
      useStore(runtime.shortcutCatalog)
      const [active, setActive] = useState(0)
      const [dialogIndex, setDialogIndex] = useState(null)
      const [triggerOpen, setTriggerOpen] = useState(false)
      const [clearArmed, setClearArmed] = useState(false)
      const [helpOpen, setHelpOpen] = useState(false)
      const stageRef = useRef(null)
      const helpRef = useRef(null)
      const stageWidth = useElementWidth(stageRef)
      const sessionId = useCurrentSession(props.useSessions)

      useEffect(() => {
        runtime.closeSettings = props.close
        refreshPanels()
        void ensurePermissionCatalog()
        void ensureModeCatalog()
        void ensurePlugins()
        return () => {
          if (runtime.closeSettings === props.close) runtime.closeSettings = null
        }
      }, [props.close])

      useEffect(() => {
        if (typeof sessionId === 'string' && sessionId !== '') {
          setSession(sessionId)
          void ensureCommands(sessionId)
        } else {
          setSession(null)
        }
      }, [sessionId])

      useEffect(() => {
        if (!clearArmed) return undefined
        const timer = setTimeout(() => setClearArmed(false), 4000)
        return () => clearTimeout(timer)
      }, [clearArmed])

      useEffect(() => {
        if (!helpOpen) return undefined
        const onPointerDown = event => {
          if (helpRef.current && event.target instanceof Node && !helpRef.current.contains(event.target)) {
            setHelpOpen(false)
          }
        }
        const onKey = event => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            setHelpOpen(false)
          }
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        window.addEventListener('keydown', onKey, true)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          window.removeEventListener('keydown', onKey, true)
        }
      }, [helpOpen])

      const saveText = (() => {
        if (!runtime.configLoaded || sourceState.status === 'loading') return translate('settings.loading')
        if (saveState.status === 'saving') return translate('settings.saving')
        if (saveState.status === 'local') return translate('settings.localSave')
        if (sourceState.status === 'local') return translate('settings.localSource')
        if (saveState.status === 'saved') return translate('settings.saved')
        return translate('settings.autoSave')
      })()
      const saveTone = saveState.status === 'local' || sourceState.status === 'local'
        ? 'warn'
        : saveState.status === 'saved'
          ? 'ok'
          : 'muted'
      const currentTheme = normalizeTheme(config.skin)
      const currentThemeMeta = THEME_BY_ID.get(currentTheme) || THEME_META[0]
      // ResizeObserver reports the stage's content box, so the wheel may use
      // nearly all of it. Leave an 8 px breathing gap for the outer stroke.
      const fittedWheel = stageWidth > 0 ? Math.max(240, Math.min(520, Math.floor(stageWidth - 8))) : 420
      const wheelSize = Math.round(fittedWheel / 2) * 2

      function openCell(index) {
        setActive(index)
        setDialogIndex(index)
      }

      function saveCell(index, next) {
        updateConfig(current => {
          const cells = current.cells.slice()
          cells[index] = normalizeCell(next)
          return { ...current, cells }
        })
        setDialogIndex(null)
      }

      function swapCells(from, to) {
        if (from === to) return
        updateConfig(current => {
          const cells = current.cells.slice()
          const moved = cells[from]
          cells[from] = cells[to] || emptyCell()
          cells[to] = moved || emptyCell()
          return { ...current, cells }
        })
        setActive(to)
      }

      function clearAll() {
        if (!clearArmed) {
          setClearArmed(true)
          return
        }
        setClearArmed(false)
        updateConfig(current => ({
          ...current,
          cells: Array.from({ length: CELL_COUNT }, emptyCell),
          seededPanels: true,
          seededCommands: true,
        }))
        setActive(0)
      }

      return h(
        'div',
        { className: 'wm-settings wm-config-page' },
        h(
          'div',
          { className: 'wm-header' },
          h('h2', { className: 'wm-title' }, translate('settings.title')),
          h(
            'div',
            { className: 'wm-header-actions' },
            h(
              'div',
              { className: 'wm-help', ref: helpRef },
              h(
                'button',
                {
                  type: 'button',
                  className: 'wm-help-button',
                  'aria-label': translate('settings.help'),
                  'aria-expanded': helpOpen,
                  onClick: () => setHelpOpen(current => !current),
                },
                '?',
              ),
              helpOpen
                ? h(
                    'div',
                    { className: 'wm-help-bubble', role: 'dialog', 'aria-label': translate('settings.help') },
                    h('p', null, translate('settings.configSubtitle')),
                    h('p', null, translate('settings.appearanceHint')),
                    h('p', null, translate('settings.doubleClickHint')),
                    h('p', null, translate('settings.dragSwapHint')),
                  )
                : null,
            ),
            h('div', { className: 'wm-status is-' + saveTone, role: 'status', 'aria-live': 'polite' },
              h('span', { className: 'wm-status-dot' }),
              saveText,
            ),
          ),
        ),
        h(
          'div',
          { className: 'wm-config-bar' },
          h(AppearanceControl, {
            value: currentTheme,
            onChange: theme => updateConfig(current => ({ ...current, skin: theme })),
          }),
          h(
            'div',
            { className: 'wm-config-actions' },
            h(
              'button',
              { type: 'button', className: 'wm-btn wm-btn-ghost', onClick: () => setTriggerOpen(true) },
              translate('settings.triggerSettings'),
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'wm-btn' + (clearArmed ? ' wm-btn-danger' : ' wm-btn-ghost'),
                onClick: clearAll,
              },
              clearArmed ? translate('settings.clearAllConfirm') : translate('settings.clearAll'),
            ),
          ),
        ),
        h(
          'div',
          {
            className: 'wm-stage',
            'data-wm-theme': currentTheme,
            ref: stageRef,
          },
          h(ThemeAmbient, { key: currentTheme, theme: currentTheme }),
          h(WheelSurface, {
            size: wheelSize,
            deadZone: config.trigger.deadZone,
            cells: config.cells,
            selected: active,
            theme: currentTheme,
            interactive: true,
            onSelect: setActive,
            onOpenCell: openCell,
            onSwap: swapCells,
          }),
          h(
            'div',
            { className: 'wm-stage-stamp', 'aria-hidden': true },
            h('span', { className: 'wm-stage-stamp-dot' }),
            h('span', { className: 'wm-stage-stamp-name' }, translate(currentThemeMeta.nameKey)),
            h('span', { className: 'wm-stage-stamp-num' }, currentThemeMeta.number + ' / 04'),
          ),
        ),
        dialogIndex !== null
          ? h(CellConfigDialog, {
              index: dialogIndex,
              cell: config.cells[dialogIndex] || emptyCell(),
              panelsState,
              commandsState,
              onClose: () => setDialogIndex(null),
              onSave: next => saveCell(dialogIndex, next),
            })
          : null,
        triggerOpen
          ? h(TriggerConfigDialog, {
              config,
              onClose: () => setTriggerOpen(false),
            })
          : null,
      )
    }

    /* ------------------------------------------------------------------ */
    /* Styles                                                             */
    /* ------------------------------------------------------------------ */

    const CSS = String.raw`
      /* ---------------------------------------------------------------- */
      /* Tokens: UI Moments' monochrome scale, bound to the Harness theme  */
      /* ---------------------------------------------------------------- */
      .wm-settings, .wm-wheel-layer, .wm-dialog-layer {
        --wm-ink: var(--dsw-alias-label-primary);
        --wm-muted: var(--dsw-alias-label-secondary);
        --wm-page: var(--dsw-alias-bg-base);
        --wm-raised: var(--dsw-alias-bg-layer-2);
        --wm-panel: var(--dsw-alias-bg-layer-2);
        --wm-mask: rgb(0 0 0 / .52);
        /* Selection and focus feedback stays blue in both themes; DSH's brand
           token is near-black in the light palette. */
        --wm-accent: #3b82f6;
        /* UI Moments derives its whole neutral scale from the ink colour, which
           keeps light and dark on the same 9 / 14 / 20 percent hairlines. */
        --wm-line: color-mix(in srgb, var(--wm-ink) 9%, transparent);
        --wm-rail: color-mix(in srgb, var(--wm-ink) 20%, transparent);
        --wm-soft: color-mix(in srgb, var(--wm-ink) 7%, transparent);
        --wm-soft-2: color-mix(in srgb, var(--wm-ink) 12%, transparent);
        --wm-well: color-mix(in srgb, var(--wm-ink) 4%, transparent);
        --wm-mono: ui-monospace, SFMono-Regular, Consolas, 'Liberation Mono', monospace;
        --wm-ease: cubic-bezier(.16, 1, .3, 1);
        --wm-spring: cubic-bezier(.3, 1.45, .5, 1);
        --wm-fast: .18s;
        --wm-shadow: 0 1px 2px rgb(0 0 0 / .4), 0 10px 28px rgb(0 0 0 / .3);
        --wm-shadow-lg: 0 1px 2px rgb(0 0 0 / .35), 0 28px 64px rgb(0 0 0 / .45);
      }
      /* ---------------------------------------------------------------- */
      /* Four wheel themes: the reference design's material tokens         */
      /* ---------------------------------------------------------------- */
      [data-wm-theme="dark"] {
        --wm-theme-page: #101114;
        --wm-theme-text: #f3f3f5;
        --wm-theme-muted: #92949e;
        --wm-theme-hub-hi: #303238;
        --wm-theme-hub-muted: #a6a9b3;
        --wm-theme-accent: #d4d5da;
        --wm-theme-accent-rgb: 212,213,218;
        --wm-theme-slice-hi: #42444a;
        --wm-theme-wheel: #24262b;
        --wm-theme-slice: #303238;
        --wm-theme-slice2: #292b30;
        --wm-theme-stroke: rgba(255,255,255,.14);
        --wm-theme-label: #f3f3f5;
        --wm-theme-center: #1d1f24;
        --wm-theme-backdrop: radial-gradient(ellipse at 50% 45%, color-mix(in srgb, var(--wm-theme-accent) 9%, transparent), transparent 42%), var(--wm-theme-page);
        --wm-theme-shadow: 0 28px 90px rgba(0,0,0,.38);
        --wm-theme-orbit-glow: none;
      }
      [data-wm-theme="light"] {
        --wm-theme-page: #f0f1f2;
        --wm-theme-text: #24272c;
        --wm-theme-muted: #59616a;
        --wm-theme-hub-hi: #fafafa;
        --wm-theme-hub-muted: #59616a;
        --wm-theme-accent: #505964;
        --wm-theme-accent-rgb: 80,89,100;
        --wm-theme-slice-hi: #fafafa;
        --wm-theme-wheel: #e2e5e8;
        --wm-theme-slice: #d3d7dc;
        --wm-theme-slice2: #e8eaed;
        --wm-theme-stroke: rgba(42,48,57,.23);
        --wm-theme-label: #252a30;
        --wm-theme-center: #f0f1f2;
        --wm-theme-backdrop: radial-gradient(ellipse at 50% 45%, color-mix(in srgb, var(--wm-theme-accent) 9%, transparent), transparent 42%), var(--wm-theme-page);
        --wm-theme-shadow: 0 24px 68px rgba(36,43,53,.16);
        --wm-theme-orbit-glow: none;
      }
      [data-wm-theme="glass"] {
        --wm-theme-page: #071522;
        --wm-theme-text: #f0fbff;
        --wm-theme-muted: #9bb9c8;
        --wm-theme-hub-hi: #15465b;
        --wm-theme-hub-muted: #b8d9e7;
        --wm-theme-accent: #82edff;
        --wm-theme-accent-rgb: 130,237,255;
        --wm-theme-slice-hi: rgba(225,250,255,.5);
        --wm-theme-wheel: rgba(101,188,215,.11);
        --wm-theme-slice: rgba(131,220,245,.22);
        --wm-theme-slice2: rgba(70,149,181,.15);
        --wm-theme-stroke: rgba(202,246,255,.48);
        --wm-theme-label: #f3fcff;
        --wm-theme-center: rgba(7,30,47,.88);
        --wm-theme-backdrop: radial-gradient(ellipse at 52% 46%, rgba(75,197,233,.22), transparent 34%), radial-gradient(ellipse at 80% 15%, rgba(110,132,255,.13), transparent 35%), var(--wm-theme-page);
        --wm-theme-shadow: 0 34px 110px rgba(0,14,32,.64), 0 20px 40px rgba(57,186,220,.16), 0 0 38px rgba(93,170,255,.12);
        --wm-theme-orbit-glow: 0 0 36px rgba(92,213,255,.12), inset 0 0 35px rgba(92,213,255,.08);
        --wm-theme-hover-filter: brightness(1.48) drop-shadow(0 0 22px rgba(130,237,255,.62));
        --wm-theme-glass-tint: rgba(101,188,215,.11);
        --wm-theme-glass-filter: blur(14px) saturate(1.7);
      }
      [data-wm-theme="pink"] {
        --wm-theme-page: #1b0713;
        --wm-theme-text: #fff3f9;
        --wm-theme-muted: #c29bb0;
        --wm-theme-hub-hi: #4a1b35;
        --wm-theme-hub-muted: #c29bb0;
        --wm-theme-accent: #ff72bd;
        --wm-theme-accent-rgb: 255,114,189;
        --wm-theme-slice-hi: #833259;
        --wm-theme-wheel: #2a1022;
        --wm-theme-slice: #52233f;
        --wm-theme-slice2: #39192f;
        --wm-theme-stroke: rgba(255,185,220,.42);
        --wm-theme-label: #fff3f9;
        --wm-theme-center: #200d19;
        --wm-theme-backdrop: var(--wm-theme-page);
        --wm-theme-shadow: 0 25px 105px rgba(255,61,157,.2), 0 22px 50px rgba(217,77,255,.19);
        --wm-theme-orbit-glow: 0 0 48px rgba(185,87,255,.12);
        --wm-theme-hover-filter: brightness(1.65) drop-shadow(0 0 15px rgba(255,101,220,.55));
      }
      .wm-settings, .wm-dialog, .wm-wheel-surface, .wm-toast, .wm-help-bubble {
        font-family: inherit;
        -webkit-font-smoothing: antialiased;
        font-synthesis: none;
      }

      /* ---------------------------------------------------------------- */
      /* Wheel overlay                                                     */
      /* ---------------------------------------------------------------- */
      html.${OPEN_CLASS}, html.${OPEN_CLASS} * { cursor: crosshair !important; user-select: none !important; }
      .wm-wheel-layer { position: fixed; inset: 0; pointer-events: none; z-index: 2147483000; }
      /* The transparent scrim owns the pointer while the wheel is open, so the
         page underneath stays visible but never receives clicks, hovers, or
         drags meant for the wheel. No backdrop colour or Canvas layer is
         painted here: theming applies to the wheel itself only. */
      .wm-scrim { position: fixed; inset: 0; z-index: 0; pointer-events: auto; background: transparent; }
      .wm-ambient-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; pointer-events: none; animation: wm-ambient-in 420ms ease both; }
      .wm-wheel-position { position: fixed; z-index: 2; pointer-events: none; }
      /* Opening motion stays on the foreground SVG and hub; the glass sheet
         keeps one static backdrop-filter pass from the first painted frame. */
      .wm-wheel-position .wm-main,
      .wm-wheel-position .wm-center { animation: wm-wheel-in 180ms var(--wm-ease); }
      .wm-wheel-surface { position: relative; box-sizing: border-box; pointer-events: none; user-select: none; }
      .wm-wheel-surface::before { content: ''; position: absolute; inset: 7px; z-index: 0; border-radius: 50%; pointer-events: none; box-shadow: var(--wm-theme-shadow); }
      .wm-wheel-surface svg { display: block; overflow: visible; shape-rendering: geometricPrecision; }
      .wm-wheel-surface > svg.wm-main { position: relative; z-index: 2; }
      .wm-cell-group { pointer-events: none; }
      .wm-stop-hi { stop-color: var(--wm-theme-slice-hi); }
      .wm-stop-hub-hi { stop-color: var(--wm-theme-hub-hi); }
      .wm-stop-slice { stop-color: var(--wm-theme-slice); }
      .wm-stop-slice2 { stop-color: var(--wm-theme-slice2); }
      .wm-stop-center { stop-color: var(--wm-theme-center); }
      .wm-disc { fill: var(--wm-theme-wheel); }
      .wm-sector { pointer-events: none; transition: filter .2s cubic-bezier(.2,.8,.2,1), opacity .18s ease; }
      .wm-sector-shape { stroke: var(--wm-theme-stroke); stroke-width: 1.05px; stroke-linejoin: round; transition: stroke .2s ease, stroke-width .2s ease; }
      .wm-skin-glass .wm-sector-shape { fill-opacity: .54; }
      .wm-sector-hit { fill: transparent; stroke: none; }
      .wm-sector.is-interactive .wm-sector-hit { pointer-events: all; cursor: pointer; }
      .wm-sector.is-empty:not(.is-selected) .wm-sector-shape { opacity: .76; }
      .wm-sector.is-selected { filter: var(--wm-theme-hover-filter, brightness(1.32) drop-shadow(0 0 13px rgba(var(--wm-theme-accent-rgb), .34))); }
      .wm-sector.is-interactive:not(.is-selected):hover { filter: var(--wm-theme-hover-filter, brightness(1.32) drop-shadow(0 0 13px rgba(var(--wm-theme-accent-rgb), .34))); }
      .wm-sector.is-selected .wm-sector-shape,
      .wm-sector.is-interactive:not(.is-selected):hover .wm-sector-shape,
      .wm-sector.is-interactive:focus-visible .wm-sector-shape { stroke: var(--wm-theme-accent); stroke-width: 2.25px; }
      .wm-sector.is-interactive:focus { outline: none; }
      .wm-sector.is-interactive:focus-visible { filter: var(--wm-theme-hover-filter, brightness(1.32) drop-shadow(0 0 13px rgba(var(--wm-theme-accent-rgb), .34))); }
      .wm-sector.is-interactive.is-draggable .wm-sector-hit { cursor: grab; }
      .wm-sector.is-drag-source { opacity: .32; }
      .wm-sector.is-drag-source .wm-sector-shape { stroke-dasharray: 4 3; }
      .wm-sector.is-drag-source .wm-cell-text { opacity: .45; }
      .wm-sector.is-drop-target { filter: var(--wm-theme-hover-filter, brightness(1.32) drop-shadow(0 0 13px rgba(var(--wm-theme-accent-rgb), .34))); }
      .wm-sector.is-drop-target .wm-sector-shape { stroke: var(--wm-theme-accent); stroke-width: 2.4px; }
      .wm-sector.is-drop-target .wm-cell-text { opacity: 1; font-weight: 650; }
      .wm-wheel-surface.is-dragging { cursor: grabbing; }
      html.wm-dragging, html.wm-dragging * { cursor: grabbing !important; user-select: none !important; }
      .wm-drag-chip { position: absolute; z-index: 5; display: inline-flex; align-items: center; gap: 7px; max-width: min(280px, 72vw); padding: 7px 12px; border: 1px solid var(--wm-rail); border-radius: 999px; background: var(--wm-panel); color: var(--wm-ink); box-shadow: var(--wm-shadow); font-size: 12px; line-height: 1.35; pointer-events: none; white-space: nowrap; transform: translate(-50%, -50%); }
      .wm-drag-chip-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; font-weight: 650; }
      .wm-drag-chip-hint { flex: none; color: var(--wm-muted); font-size: 11px; font-weight: 500; }
      .wm-cell-text { fill: var(--wm-theme-label); opacity: .93; text-anchor: middle; font-family: inherit; font-weight: 550; letter-spacing: .01em; pointer-events: none; }
      .wm-cell-text.is-inner { font-weight: 600; }
      .wm-cell-text.is-selected { opacity: 1; font-weight: 650; }
      .wm-sector.is-empty:not(.is-selected) .wm-cell-text { opacity: .75; }
      .wm-pointer-glaze { mix-blend-mode: screen; pointer-events: none; }
      .wm-hub-fill { stroke: var(--wm-theme-stroke); stroke-width: 1.5px; filter: drop-shadow(0 4px 15px rgba(0,0,0,.18)); }
      .wm-skin-glass .wm-glass-sheet { position: absolute; z-index: 1; border-radius: 50%; pointer-events: none; background: var(--wm-theme-glass-tint); -webkit-backdrop-filter: var(--wm-theme-glass-filter); backdrop-filter: var(--wm-theme-glass-filter); }
      @supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
        .wm-skin-glass .wm-glass-sheet { background: rgba(15,42,59,.72); }
      }
      /* DSH's ui-theme applies corner-shape: superellipse(1.5) to every element
         and pseudo-element. Full circles and pills must opt back into circular
         corners, or the wheel's glass sheet and hub become squircles with extra
         corners outside the circular sectors. */
      .wm-drag-chip,
      .wm-skin-glass .wm-glass-sheet,
      .wm-toast,
      .wm-toast-dot,
      .wm-status,
      .wm-status-dot,
      .wm-tag,
      .wm-btn,
      .wm-switch,
      .wm-switch-track,
      .wm-switch-thumb,
      .wm-help-button,
      .wm-dialog-close,
      .wm-type-card,
      .wm-theme-swatch,
      .wm-stage-stamp-dot,
      .wm-stage::before,
      .wm-stage::after,
      .wm-wheel-surface::before {
        corner-shape: round;
      }

      /* ---------------------------------------------------------------- */
      /* Wheel hub                                                         */
      /* ---------------------------------------------------------------- */
      .wm-center { position: absolute; z-index: 3; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; padding: 8px; box-sizing: border-box; overflow: hidden; text-align: center; pointer-events: none; }
      .wm-center-kind { color: var(--wm-theme-accent); font-size: 9px; line-height: 1.2; font-weight: 600; letter-spacing: .12em; text-transform: uppercase; }
      .wm-center-title { color: var(--wm-theme-label); font-size: 12px; line-height: 1.3; font-weight: 650; max-width: 100%; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; word-break: break-word; overflow-wrap: anywhere; }
      .wm-center-sub { color: var(--wm-theme-hub-muted); font-size: 10px; line-height: 1.3; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .wm-center-hint { color: var(--wm-theme-hub-muted); font-size: 10px; line-height: 1.4; font-weight: 550; max-width: 100%; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }

      /* ---------------------------------------------------------------- */
      /* Toast                                                             */
      /* ---------------------------------------------------------------- */
      .wm-toast { position: fixed; left: 50%; bottom: clamp(150px, 24vh, 236px); transform: translateX(-50%); z-index: 2147483600; display: flex; align-items: center; gap: 9px; max-width: min(520px, calc(100vw - 32px)); box-sizing: border-box; padding: 10px 18px; border-radius: 999px; background: var(--wm-ink); color: var(--wm-page); box-shadow: var(--wm-shadow); font-size: 12.5px; line-height: 1.5; pointer-events: none; animation: wm-toast-in 220ms var(--wm-spring); }
      .wm-toast-dot { width: 6px; height: 6px; border-radius: 50%; flex: none; background: currentColor; opacity: .55; }
      .wm-toast.is-success .wm-toast-dot { background: var(--dsw-alias-state-success-primary); opacity: 1; }
      .wm-toast.is-error .wm-toast-dot { background: var(--dsw-alias-state-error-primary); opacity: 1; }
      .wm-toast.is-info .wm-toast-dot { background: var(--dsw-alias-state-idle-primary); opacity: 1; }
      .wm-toast-text { overflow-wrap: anywhere; }

      /* ---------------------------------------------------------------- */
      /* Settings page                                                     */
      /* ---------------------------------------------------------------- */
      .wm-settings { display: flex; flex-direction: column; gap: 20px; padding: 2px 0 40px; color: var(--wm-ink); font-size: 13px; line-height: 1.6; }
      .wm-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; }
      .wm-header-actions { display: flex; align-items: center; gap: 8px; flex: none; }
      .wm-title { margin: 0; font-size: 21px; line-height: 1.2; font-weight: 650; letter-spacing: -.01em; }
      .wm-status { display: inline-flex; align-items: center; gap: 7px; flex: none; margin-top: 3px; padding: 5px 11px; border: 1px solid var(--wm-line); border-radius: 999px; color: var(--wm-muted); font-size: 11px; white-space: nowrap; transition: color var(--wm-fast) var(--wm-ease); }
      .wm-status-dot { width: 6px; height: 6px; border-radius: 50%; flex: none; background: var(--dsw-alias-state-idle-primary); }
      .wm-status.is-ok .wm-status-dot { background: var(--dsw-alias-state-success-primary); }
      .wm-status.is-ok { color: var(--wm-ink); border-color: var(--wm-rail); }
      .wm-status.is-warn { color: var(--dsw-alias-state-warn-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 40%, transparent); }
      .wm-status.is-warn .wm-status-dot { background: var(--dsw-alias-state-warn-primary); }
      .wm-status.is-muted { color: var(--wm-muted); }

      .wm-list { display: flex; flex-direction: column; gap: 2px; max-height: 288px; overflow: auto; padding: 5px; border: 1px solid var(--wm-line); border-radius: 14px; background: var(--wm-well); scrollbar-width: thin; }
      .wm-row { appearance: none; width: 100%; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left; border: 0; border-radius: 9px; background: transparent; color: inherit; font: inherit; padding: 8px 10px; cursor: pointer; transition: background var(--wm-fast) var(--wm-ease); }
      .wm-row:hover { background: var(--wm-soft); }
      .wm-row.is-active { background: var(--wm-soft-2); }
      .wm-row:focus-visible { outline: 2px solid var(--wm-accent); outline-offset: -2px; }
      .wm-row-name { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; font-size: 12.5px; font-weight: 600; line-height: 1.4; }
      .wm-row-title { font-weight: 650; }
      .wm-row-desc { color: var(--wm-muted); font-size: 11.5px; line-height: 1.45; overflow-wrap: anywhere; }
      .wm-code { font-family: var(--wm-mono); font-size: 12px; }
      .wm-tag { flex: none; padding: 1px 7px; border: 1px solid var(--wm-line); border-radius: 999px; color: var(--wm-muted); font-size: 10px; font-weight: 500; line-height: 1.6; }
      .wm-empty { padding: 12px 8px; color: var(--wm-muted); font-size: 11.5px; text-align: center; }

      .wm-field { display: flex; flex-direction: column; gap: 6px; }
      .wm-field-label { color: var(--wm-ink); font-size: 12px; font-weight: 600; }
      .wm-field-hint { color: var(--wm-muted); font-size: 11.5px; line-height: 1.55; }
      .wm-field-hint.is-error { color: var(--dsw-alias-state-error-primary); }
      .wm-input { width: 100%; box-sizing: border-box; appearance: none; border: 1px solid var(--wm-line); border-radius: 10px; background: var(--wm-well); color: var(--wm-ink); font: inherit; font-size: 12.5px; line-height: 1.4; padding: 8px 11px; outline: none; transition: border-color var(--wm-fast) var(--wm-ease), box-shadow var(--wm-fast) var(--wm-ease); }
      .wm-input:hover { border-color: var(--wm-rail); }
      .wm-input:focus { border-color: var(--wm-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--wm-accent) 20%, transparent); }
      .wm-input::placeholder { color: var(--wm-muted); opacity: .75; }
      .wm-textarea { min-height: 128px; resize: vertical; font-family: var(--wm-mono); font-size: 12px; line-height: 1.6; }

      .wm-note { border: 1px solid var(--wm-line); border-radius: 12px; background: var(--wm-soft); color: var(--wm-muted); font-size: 11.5px; line-height: 1.6; padding: 10px 12px; }
      .wm-note.is-error { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 42%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent); color: var(--dsw-alias-state-error-primary); }
      .wm-note.is-warn { border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 42%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, transparent); color: var(--dsw-alias-state-warn-primary); }

      .wm-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding-top: 2px; }
      .wm-mention-insert { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
      .wm-mention-panel { width: 100%; box-sizing: border-box; display: flex; flex-direction: column; gap: 8px; padding: 10px; border: 1px solid var(--wm-line); border-radius: 12px; background: var(--wm-well); }
      .wm-mention-panel .wm-list { max-height: 180px; }
      .wm-btn { appearance: none; border: 1px solid var(--wm-line); border-radius: 999px; background: transparent; color: var(--wm-ink); font: inherit; font-size: 12px; font-weight: 550; line-height: 1.35; padding: 7px 14px; cursor: pointer; transition: background var(--wm-fast) var(--wm-ease), border-color var(--wm-fast) var(--wm-ease), color var(--wm-fast) var(--wm-ease), opacity 80ms linear; }
      .wm-btn:not(:disabled):hover { background: var(--wm-soft); border-color: var(--wm-rail); }
      .wm-btn:disabled { opacity: .45; cursor: not-allowed; }
      .wm-btn:focus-visible { outline: 2px solid var(--wm-accent); outline-offset: 2px; }
      .wm-btn-ghost { border-color: transparent; color: var(--wm-muted); }
      .wm-btn-ghost:not(:disabled):hover { border-color: var(--wm-line); background: var(--wm-soft); color: var(--wm-ink); }
      .wm-btn-danger { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 50%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); color: var(--dsw-alias-state-error-primary); }
      .wm-btn-primary { border-color: var(--wm-ink); background: var(--wm-ink); color: var(--wm-page); }
      .wm-btn-primary:not(:disabled):hover { border-color: var(--wm-ink); background: var(--wm-ink); color: var(--wm-page); opacity: .88; }
      .wm-btn:not(:disabled):active,
      .wm-btn-primary:not(:disabled):active,
      .wm-btn-ghost:not(:disabled):active,
      .wm-type-card:active,
      .wm-row:active,
      .wm-help-button:active,
      .wm-dialog-close:active { opacity: .72; }
      .wm-type-card:not(:disabled):not(.is-active):active { background: var(--wm-soft-2); }

      .wm-switch-row { display: flex; align-items: center; gap: 9px; flex: none; }
      .wm-switch-label { color: var(--wm-muted); font-size: 11.5px; }
      .wm-switch { appearance: none; flex: none; border: 0; background: transparent; padding: 0; cursor: pointer; border-radius: 999px; }
      .wm-switch-track { display: block; position: relative; width: 36px; height: 21px; border-radius: 999px; background: var(--wm-raised); border: 1px solid var(--wm-line); transition: background var(--wm-fast) var(--wm-ease), border-color var(--wm-fast) var(--wm-ease); }
      .wm-switch-thumb { position: absolute; top: 2px; left: 2px; width: 15px; height: 15px; border-radius: 50%; background: var(--wm-muted); transition: transform var(--wm-fast) var(--wm-ease), background var(--wm-fast) var(--wm-ease); }
      .wm-switch.is-on .wm-switch-track { background: var(--wm-ink); border-color: var(--wm-ink); }
      .wm-switch.is-on .wm-switch-thumb { transform: translateX(15px); background: var(--wm-page); }
      .wm-switch:focus-visible { outline: 2px solid var(--wm-accent); outline-offset: 3px; }

      .wm-name-row { display: flex; align-items: center; gap: 12px; }
      .wm-name-label { flex: none; color: var(--wm-muted); font-size: 12px; font-weight: 600; }
      .wm-name-row .wm-input { flex: 1 1 auto; min-width: 0; }
      .wm-mode-row { display: flex; align-items: center; gap: 12px; }
      .wm-mode-label { flex: none; color: var(--wm-muted); font-size: 12px; font-weight: 600; }
      .wm-select-menu { position: relative; flex: 0 0 auto; width: 200px; max-width: 100%; }
      .wm-select-trigger { appearance: none; width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px; box-sizing: border-box; border: 1px solid var(--wm-line); border-radius: 10px; background: var(--wm-well); color: var(--wm-ink); font: inherit; font-size: 12.5px; line-height: 1.4; padding: 8px 11px; text-align: left; cursor: pointer; transition: border-color var(--wm-fast) var(--wm-ease), box-shadow var(--wm-fast) var(--wm-ease); }
      .wm-select-trigger:hover, .wm-select-menu.is-open .wm-select-trigger { border-color: var(--wm-rail); }
      .wm-select-trigger:focus-visible { outline: 2px solid var(--wm-accent); outline-offset: 2px; }
      .wm-select-value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .wm-select-caret { flex: none; width: 0; height: 0; border-left: 3.5px solid transparent; border-right: 3.5px solid transparent; border-top: 4.5px solid var(--wm-muted); transition: transform var(--wm-fast) var(--wm-ease); }
      .wm-select-menu.is-open .wm-select-caret { transform: rotate(180deg); }
      .wm-select-popup { position: absolute; z-index: 30; top: calc(100% + 6px); left: 0; right: 0; display: flex; flex-direction: column; gap: 2px; padding: 5px; border: 1px solid var(--wm-line); border-radius: 12px; background: var(--wm-panel); box-shadow: var(--wm-shadow); animation: wm-fade-in 120ms var(--wm-ease); }
      .wm-select-option { appearance: none; width: 100%; border: 0; border-radius: 8px; background: transparent; color: var(--wm-muted); font: inherit; font-size: 12.5px; line-height: 1.4; padding: 8px 10px; text-align: left; cursor: pointer; }
      .wm-select-option.is-active { background: var(--wm-soft); color: var(--wm-ink); }
      .wm-select-option.is-selected { color: var(--wm-ink); font-weight: 650; }
      .wm-select-option.is-selected.is-active { background: var(--wm-soft-2); }
      .wm-select-option:focus-visible { outline: 2px solid var(--wm-accent); outline-offset: -2px; }
      .wm-number-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
      .wm-config-page { gap: 14px; padding-bottom: 24px; }
      .wm-config-bar { display: grid; grid-template-columns: minmax(0, 420px) auto; align-items: start; gap: 16px 24px; }
      .wm-config-actions { display: flex; align-items: center; justify-content: flex-end; gap: 8px; flex-wrap: wrap; padding-top: 2px; }
      .wm-appearance { display: flex; flex-direction: column; gap: 9px; width: 100%; max-width: 420px; }
      .wm-theme-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
      .wm-appearance-label { color: var(--wm-ink); font-size: 12px; font-weight: 650; letter-spacing: .01em; }
      .wm-theme-count { color: var(--wm-muted); font-size: 10px; letter-spacing: .08em; }
      .wm-theme-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .wm-theme-card { --swatch: #777; --swatch-ring: rgba(127,127,127,.2); appearance: none; display: flex; align-items: center; gap: 9px; width: 100%; padding: 9px 11px; border: 1px solid var(--wm-line); border-radius: 10px; background: transparent; color: var(--wm-ink); font: inherit; text-align: left; cursor: pointer; transition: border-color .2s ease, background .2s ease, transform .2s ease, box-shadow .2s ease; }
      .wm-theme-card:hover { transform: translateY(-1px); border-color: var(--wm-rail); background: var(--wm-soft); }
      .wm-theme-card.is-active { border-color: var(--wm-ink); background: var(--wm-soft); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--wm-ink) 42%, transparent); }
      .wm-theme-swatch { width: 15px; height: 15px; flex: none; border-radius: 50%; background: var(--swatch); box-shadow: 0 0 0 3px var(--swatch-ring); }
      .wm-theme-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; font-weight: 600; line-height: 1.4; }
      .wm-theme-num { margin-left: auto; color: var(--wm-muted); font-size: 9px; font-variant-numeric: tabular-nums; }
      .wm-theme-card:focus-visible { outline: 2px solid var(--wm-accent); outline-offset: 2px; }
      .wm-theme-note { padding-top: 9px; border-top: 1px solid var(--wm-line); }
      .wm-theme-note-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
      .wm-theme-note-head strong { color: var(--wm-ink); font-size: 10px; line-height: 1.5; font-weight: 650; }
      .wm-theme-note-head span { flex: none; color: var(--wm-muted); font-size: 8px; letter-spacing: .14em; }
      .wm-theme-note p { margin: 5px 0 0; color: var(--wm-muted); font-size: 10px; line-height: 1.7; }
      .wm-stage { position: relative; isolation: isolate; overflow: hidden; width: 100%; min-height: 600px; box-sizing: border-box; padding: 28px 24px 34px; display: grid; place-items: center; border-radius: 24px; color: var(--wm-theme-text); background: var(--wm-theme-backdrop); transition: background-color .35s ease, color .35s ease; }
      /* The reference's faint orbit lines sit behind the wheel and let the
         glass material reveal them through its translucent facets. */
      .wm-stage::before { content: ''; position: absolute; z-index: 1; left: 8%; right: 8%; top: 8%; bottom: 8%; border: 1px solid var(--wm-theme-stroke); border-radius: 50%; transform: scaleY(.34); opacity: .3; box-shadow: var(--wm-theme-orbit-glow, none); pointer-events: none; }
      .wm-stage::after { content: ''; position: absolute; z-index: 1; left: 50%; top: 50%; width: min(82%, 680px); aspect-ratio: 1; transform: translate(-50%, -50%); border: 1px solid var(--wm-theme-stroke); border-radius: 50%; opacity: .14; pointer-events: none; }
      .wm-stage > .wm-ambient-canvas { z-index: 0; }
      .wm-stage .wm-wheel-surface { z-index: 2; }
      .wm-stage-stamp { position: absolute; left: 24px; bottom: 20px; z-index: 3; display: flex; align-items: center; gap: 8px; color: var(--wm-theme-muted); font-size: 9px; line-height: 1.4; letter-spacing: .14em; text-transform: uppercase; pointer-events: none; }
      .wm-stage-stamp-dot { width: 6px; height: 6px; flex: none; border-radius: 50%; background: var(--wm-theme-accent); box-shadow: 0 0 12px rgba(var(--wm-theme-accent-rgb), .6); }
      .wm-stage-stamp-name { color: var(--wm-theme-label); font-weight: 600; letter-spacing: .08em; }
      .wm-stage-stamp-num { margin-left: 4px; font-variant-numeric: tabular-nums; }

      .wm-help { position: relative; display: flex; }
      .wm-help-button { appearance: none; width: 24px; height: 24px; border: 1px solid var(--wm-line); border-radius: 999px; background: transparent; color: var(--wm-muted); font: inherit; font-size: 12px; font-weight: 600; line-height: 1; cursor: pointer; transition: color var(--wm-fast) var(--wm-ease), border-color var(--wm-fast) var(--wm-ease); }
      .wm-help-button:hover, .wm-help-button[aria-expanded="true"] { border-color: var(--wm-rail); color: var(--wm-ink); }
      .wm-help-button:focus-visible { outline: 2px solid var(--wm-accent); outline-offset: 3px; }
      .wm-help-bubble { position: absolute; top: calc(100% + 10px); right: 0; z-index: 60; width: min(360px, calc(100vw - 40px)); display: flex; flex-direction: column; gap: 8px; padding: 14px 16px; border: 1px solid var(--wm-line); border-radius: 14px; background: var(--wm-panel); color: var(--wm-muted); box-shadow: var(--wm-shadow); font-size: 12px; line-height: 1.65; animation: wm-fade-in 140ms var(--wm-ease); }
      .wm-help-bubble p { margin: 0; }

      /* ---------------------------------------------------------------- */
      /* Dialogs                                                           */
      /* ---------------------------------------------------------------- */
      .wm-dialog-layer { position: fixed; inset: 0; z-index: 2147483400; display: flex; align-items: center; justify-content: center; padding: 24px; }
      .wm-dialog-scrim { position: absolute; inset: 0; background: var(--wm-mask); animation: wm-fade-in 160ms var(--wm-ease); }
      .wm-dialog { position: relative; width: min(620px, calc(100vw - 32px)); max-height: min(86vh, 800px); display: flex; flex-direction: column; overflow: hidden; border: 1px solid var(--wm-line); border-radius: 20px; background: var(--wm-panel); box-shadow: var(--wm-shadow-lg); animation: wm-dialog-in 220ms var(--wm-ease); }
      .wm-dialog-head { position: relative; z-index: 2; flex: none; display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 18px 20px 14px; border-bottom: 1px solid var(--wm-line); }
      .wm-dialog-head-copy { min-width: 0; }
      .wm-dialog-title { color: var(--wm-ink); font-size: 15px; font-weight: 650; line-height: 1.35; }
      .wm-dialog-sub { margin-top: 4px; color: var(--wm-muted); font-size: 11.5px; line-height: 1.5; }
      .wm-dialog-close { appearance: none; flex: none; width: 28px; height: 28px; border: 1px solid var(--wm-line); border-radius: 999px; background: transparent; color: var(--wm-muted); font: inherit; font-size: 16px; line-height: 1; cursor: pointer; transition: color var(--wm-fast) var(--wm-ease), border-color var(--wm-fast) var(--wm-ease), background var(--wm-fast) var(--wm-ease); }
      .wm-dialog-close:hover { border-color: var(--wm-rail); background: var(--wm-soft); color: var(--wm-ink); }
      .wm-dialog-close:focus-visible { outline: 2px solid var(--wm-accent); outline-offset: 2px; }
      .wm-dialog-body { position: relative; z-index: 1; flex: 0 1 auto; min-height: 0; display: flex; flex-direction: column; gap: 16px; padding: 18px 20px; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-gutter: stable; }
      .wm-dialog-foot { position: relative; z-index: 3; flex: none; display: flex; justify-content: flex-end; gap: 10px; padding: 14px 20px; border-top: 1px solid var(--wm-line); }
      .wm-dialog-stack { display: flex; flex-direction: column; gap: 14px; }
      .wm-dialog-section-title { color: var(--wm-ink); font-size: 12.5px; font-weight: 600; }
      .wm-dialog-picker { display: flex; flex-direction: column; gap: 8px; }
      .wm-dialog .wm-list { max-height: 244px; }
      .wm-type-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
      .wm-type-card { appearance: none; min-height: 40px; display: grid; place-items: center; border: 1px solid var(--wm-line); border-radius: 999px; background: transparent; color: var(--wm-muted); font: inherit; font-size: 12px; font-weight: 550; padding: 9px 8px; cursor: pointer; text-align: center; transition: color var(--wm-fast) var(--wm-ease), border-color var(--wm-fast) var(--wm-ease), background var(--wm-fast) var(--wm-ease); }
      .wm-type-card:hover { border-color: var(--wm-rail); color: var(--wm-ink); }
      .wm-type-card.is-active { border-color: var(--wm-ink); background: var(--wm-ink); color: var(--wm-page); }
      .wm-type-card:focus-visible { outline: 2px solid var(--wm-accent); outline-offset: 2px; }
      .wm-type-card-title { line-height: 1.3; }
      .wm-record-box { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 14px; border: 1px solid var(--wm-rail); border-radius: 14px; background: var(--wm-soft); transition: border-color var(--wm-fast) var(--wm-ease), background var(--wm-fast) var(--wm-ease); }
      .wm-record-box.is-recording { border-style: solid; border-color: var(--wm-accent); background: color-mix(in srgb, var(--wm-accent) 10%, transparent); animation: wm-record-pulse 1.5s ease-in-out infinite; }
      .wm-record-value { flex: 1 1 180px; min-height: 26px; display: flex; align-items: center; appearance: none; border: 0; border-radius: 7px; background: transparent; color: inherit; font: inherit; text-align: left; padding: 0; cursor: pointer; }
      .wm-record-value:hover { color: var(--wm-ink); }
      .wm-record-value:disabled { cursor: default; }
      .wm-record-value:focus-visible { outline: 2px solid var(--wm-accent); outline-offset: 3px; }
      .wm-record-placeholder { color: var(--wm-muted); font-size: 11.5px; }
      .wm-record-box.is-recording .wm-record-placeholder { color: var(--wm-ink); }
      .wm-kbd { display: inline-flex; align-items: center; padding: 4px 9px; border: 1px solid var(--wm-rail); border-bottom-width: 2px; border-radius: 7px; background: var(--wm-well); color: var(--wm-ink); font-family: var(--wm-mono); font-size: 12px; }

      /* ---------------------------------------------------------------- */
      /* Motion                                                            */
      /* ---------------------------------------------------------------- */
      @keyframes wm-dialog-in { from { opacity: 0; translate: 0 12px; } }
      @keyframes wm-wheel-in { from { opacity: 0; translate: 0 6px; } }
      @keyframes wm-fade-in { from { opacity: 0; } }
      @keyframes wm-ambient-in { from { opacity: 0; } }
      @keyframes wm-toast-in { from { opacity: 0; translate: 0 6px; } }
      @keyframes wm-record-pulse { 0%, 100% { box-shadow: 0 0 0 0 transparent; } 50% { box-shadow: 0 0 0 4px color-mix(in srgb, var(--wm-accent) 16%, transparent); } }

      @media (max-width: 760px) {
        .wm-config-bar { grid-template-columns: minmax(0, 1fr); }
        .wm-config-actions { justify-content: flex-start; }
      }
      @media (max-width: 640px) {
        .wm-header { flex-direction: column; }
        .wm-number-grid { grid-template-columns: minmax(0, 1fr); }
        .wm-type-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .wm-dialog-layer { padding: 12px; }
        .wm-name-row, .wm-mode-row { flex-direction: column; align-items: stretch; }
        .wm-select-menu { width: 100%; }
        .wm-stage { min-height: 460px; padding: 22px 12px 30px; border-radius: 18px; }
        .wm-stage-stamp { left: 16px; bottom: 14px; font-size: 8px; letter-spacing: .1em; }
      }
      @media (prefers-reduced-motion: reduce) {
        .wm-scrim, .wm-ambient-canvas, .wm-wheel-position .wm-main, .wm-wheel-position .wm-center, .wm-toast, .wm-dialog, .wm-dialog-scrim, .wm-help-bubble, .wm-record-box.is-recording, .wm-select-popup { animation: none !important; }
        .wm-sector,
        .wm-theme-card,
        .wm-sector-shape,
        .wm-btn,
        .wm-input,
        .wm-row,
        .wm-type-card,
        .wm-select-trigger,
        .wm-select-caret,
        .wm-select-option,
        .wm-switch-track,
        .wm-switch-thumb { transition: none !important; }
      }
    `

    /* ------------------------------------------------------------------ */
    /* Host/client entry                                                  */
    /* ------------------------------------------------------------------ */

    function apply(ctx) {
      runtime.ctx = ctx
      runtime.disposed = false
      runtime.lang = langOf(ctx)
      try {
        // Choose conversation is gone; drop the browser history it used to keep.
        localStorage.removeItem(LEGACY_HISTORY_KEY)
      } catch {
        // Browser storage may be unavailable.
      }
      try {
        const slots = ctx.get('slots')
        reportDiag('apply', {
          version: VERSION,
          entriesOfSlot: slots ? typeof slots.entriesOfSlot : 'missing',
          entries: slots ? typeof slots.entries : 'missing',
          subscribe: slots ? typeof slots.subscribe : 'missing',
          locale: runtime.lang,
        })
      } catch {
        // Diagnostics only.
      }

      ctx.effect(() => {
        const disposers = []
        try {
          disposers.push(ctx.locale.register(NS, 'en', EN))
          disposers.push(ctx.locale.register(NS, 'zh', ZH))
        } catch {
          // The local dictionaries still localize the wheel.
        }
        try {
          runtime.t = ctx.locale.bind(NS)
        } catch {
          runtime.t = null
        }
        try {
          disposers.push(ctx.locale.subscribe(() => {
            runtime.lang = langOf(ctx)
            runtime.localeTick.set(runtime.localeTick.get() + 1)
          }))
        } catch {
          // Locale is optional; the wheel falls back to its local copy.
        }
        return () => {
          for (const dispose of disposers) {
            try {
              if (typeof dispose === 'function') dispose()
            } catch {
              // ignore
            }
          }
        }
      }, 'wheel-menu: locale')

      ctx.effect(() => {
        const style = document.createElement('style')
        style.id = 'dsh-wheel-menu-styles'
        style.textContent = CSS
        document.head.appendChild(style)
        return () => {
          try {
            style.remove()
          } catch {
            // ignore
          }
        }
      }, 'wheel-menu: styles')

      ctx.effect(() => {
        let off = null
        let shortcuts
        try {
          shortcuts = ctx.get('shortcuts')
        } catch {
          shortcuts = undefined
        }
        runtime.shortcuts = shortcuts || null
        if (!shortcuts || !shortcuts.catalog || typeof shortcuts.catalog.getSnapshot !== 'function') {
          runtime.shortcutCatalog.set([])
          reportDiag('shortcuts', { service: 'missing' })
          return () => {
            runtime.shortcuts = null
          }
        }
        const publish = () => {
          try {
            const rows = shortcuts.catalog.getSnapshot()
            runtime.shortcutCatalog.set(Array.isArray(rows) ? rows : [])
          } catch {
            // Keep the previous catalog on a transient read failure.
          }
        }
        publish()
        try {
          if (typeof shortcuts.catalog.subscribe === 'function') off = shortcuts.catalog.subscribe(publish)
        } catch {
          // The wheel still works with the initial snapshot.
        }
        const rows = runtime.shortcutCatalog.get()
        reportDiag('shortcuts', {
          service: 'present',
          count: rows.length,
          registryInvoke: Boolean(shortcuts.registry && typeof shortcuts.registry.invoke === 'function'),
        })
        return () => {
          try {
            if (typeof off === 'function') off()
          } catch {
            // ignore
          }
          runtime.shortcuts = null
          runtime.shortcutCatalog.set([])
        }
      }, 'wheel-menu: shortcut catalog')

      ctx.effect(() => {
        const slots = ctx.get('slots')
        const disposers = []
        if (slots && typeof slots.subscribe === 'function') {
          for (const key of ['sidebar.panellist', 'main']) {
            try {
              disposers.push(slots.subscribe(key, () => refreshPanels()))
            } catch {
              // Live updates are best effort; opening the settings page re-reads them.
            }
          }
        }
        return () => {
          for (const dispose of disposers) {
            try {
              dispose()
            } catch {
              // ignore
            }
          }
        }
      }, 'wheel-menu: panel catalog')

      ctx.effect(() => {
        const disposers = []
        const watch = (install) => {
          try {
            const dispose = install()
            if (typeof dispose === 'function') disposers.push(dispose)
          } catch (failure) {
            reportDiag('catalog-watch', { error: textError(failure) })
          }
        }
        const refreshAll = () => {
          void ensurePermissionCatalog(true)
          void ensureModeCatalog(true)
          void ensurePlugins(true)
          if (runtime.sessionId) void ensureCommands(runtime.sessionId, true)
        }
        watch(() => ctx.remote.$on('permission-presets/catalog-changed', () => {
          void ensurePermissionCatalog(true)
        }))
        watch(() => ctx.remote.$on('plugin-manager/changed', refreshAll))
        watch(() => ctx.remote.$on('settings/document-updated', namespace => {
          if (namespace !== 'agent-preset-registry') return
          void ensureModeCatalog(true)
        }))
        watch(() => ctx.on('connection/reset', refreshAll))
        return () => {
          for (const dispose of disposers) {
            try {
              dispose()
            } catch {
              // ignore
            }
          }
        }
      }, 'wheel-menu: catalog invalidation')

      ctx.effect(() => () => {
        runtime.disposed = true
        stopPermissionWatch()
        stopModeWatch()
        runtime.closeSettings = null
        if (runtime.saveTimer !== null) {
          clearTimeout(runtime.saveTimer)
          runtime.saveTimer = null
        }
        if (runtime.saveRetryTimer !== null) {
          clearTimeout(runtime.saveRetryTimer)
          runtime.saveRetryTimer = null
        }
        if (runtime.toastTimer !== null) {
          clearTimeout(runtime.toastTimer)
          runtime.toastTimer = null
        }
        try {
          document.documentElement.classList.remove(OPEN_CLASS)
        } catch {
          // ignore
        }
      }, 'wheel-menu: teardown')

      ctx.slots.inject('shell.overlay', () =>
        ctx.slots.register(
          {
            name: 'shell.overlay',
            id: 'wheel-menu',
            order: 60,
          },
          WheelOverlay,
        ),
      )

      ctx.slots.inject('settings.section', () =>
        ctx.slots.register(
          {
            name: 'settings.section',
            id: 'wheel-menu',
            order: 25,
            label: () => translate('settings.nav'),
          },
          WheelConfigPage,
        ),
      )

      refreshPanels()
      void ensurePermissionCatalog()
      void ensureModeCatalog()
      void ensurePlugins()
      void loadConfig()
    }

    return {
      name: 'dsh-wheel-menu-client',
      inject: [
        'slots',
        'locale',
        'remote',
        'remote.commands',
        'remote.permissionPresets',
        'remote.agentPresets',
        'remote.pluginManager',
        'shortcuts',
      ],
      apply,
    }
  },
})
