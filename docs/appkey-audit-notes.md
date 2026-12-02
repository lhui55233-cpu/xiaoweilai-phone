# AppKeyAudit 快照（已从运行时删除，内容原样保留）

- 来源：`js/15-group-aa-block-start.js` 的 `window.AppKeyAudit`（2026-11-26 全量审计）
- 迁移：2026-12-02 孤儿清理（第二阶段 O4），先迁移、核对后再删运行时快照
- HEAD：47d5259（分支 refactor/orphan-cleanup）
- 方法：localStorage 调用 + 字面量键全量 grep，逐键核对读写形状；
  chara_card_v2/v3 是角色卡 spec 版本号、不是键，已排除
- 结论：共 124 个固定键（既有 123 + 本组新增 read_daily_v1），按 15 个域分组，
  并按 T 组 A20 命名空间分 charOwned / system 两类；顶层键无同名异构冲突
  （两个功能共用一键写不同结构的情况为 0），故无键迁移、无数据丢失风险
- 唯一发现：`phone_ui_prefs_v1.themeCustom` 子字段分歧（见 notes），属两组约定
  待统一，AA 不修、只做兼容读
- 注意：本快照是 2026-11-26 的静态记录，之后新增的键不在其中；查新键请重新 grep

```js
window.AppKeyAudit = (function () {
    var domains = {
        wechat: ['phone_wechat_store_v2', 'phone_wechat_store_v1', 'phone_my_persona', 'phone_my_persona_data', 'phone_chatbg_v1', 'wx_moments_cover', 'wx_sticker_tags_v1', 'wx_pill_v1', 'phone_forum_posts_v1', 'phone_forum_replies_v1', 'phone_forum_favs', 'phone_banned_words_v1', 'wx_files_v1'],
        cike: ['cike_cache_v1', 'cike_album_v1', 'cike_welcome_v1', 'cike_char_day_v1', 'cike_char_look_v1', 'ck_diary_meta_v1', 'ck_diary_settings', 'ck_anec_bg', 'sealed_days_v1', 'wake_lottery_v1', 'char_special_dates_v1', 'char_proactive_state_v1', 'char_humanize_v1', 'char_drives_v1', 'char_dreams_v1', 'char_goals_v1', 'char_promises_v1', 'char_inner_log_v1', 'char_inner_state_v1', 'char_inner_switches_v1', 'char_card_import_v1', 'os_character'],
        otome: ['otome_affection_v1', 'otome_custom_char_v1', 'otome_fish_v1', 'otome_garden_v1', 'otome_home_v1', 'otome_play_v1', 'otome_cook_v1', 'otome_mochi_v1', 'otome_voice_v1', 'duet_history_v1', 'duet_playlist_v1', 'tarot_night_v1', 'tarot_history_v1'],
        focus: ['focus_log_v1', 'focus_state_v1'],
        novel: ['novel_store_v1', 'novel_annotations_v1', 'novel_theme_v1', 'novel_api_key', 'novel_base_url', 'coread_char_v1', 'read_stats_v1', 'read_words_v1', 'read_quotes_v1', 'read_daily_v1', 'novel_book_covers_v1'], /* GROUP-BU：换封面新键 */
        script: ['phone_script_custom_v1', 'phone_script_memories_v1', 'phone_script_session_v1'],
        guichao: ['guichao.memories.v1', 'guichao.diaries.v1', 'guichao_mem_index_v1'],
        schedule: ['phone_schedule_v1', 'phone_memo_v1', 'nobeidanci_stats_v1', 'habit_checkins_v1', 'habits_v1', 'phone_habit_v1'],
        pet: ['phone_catos_v1'],
        settings: ['phone_settings_v3', 'phone_prompts_v1', 'sys_layout_v1', 'iconsystem_v1', 'desktop_widgets_v2', 'phone_ui_prefs_v1', 'phone_widgets_v1', 'phone_weather_v1', 'phone_wallpaper_v1', 'phone_wallpaper_dim_dark', 'phone_lock_passcode', 'phone_lock_disabled', 'phone_lock_pw_hash_v1', 'phone_lock_salt_v1', 'phone_lock_pw_kind_v1', 'phone_lock_relock_v1', 'phone_lock_scramble_v1', 'phone_lock_decoy_v1', 'phone_lock_fail_v1', 'phone_lock_cool_v1', 'phone_lock_attempts_v1', 'phone_lock_last_verified_v1', 'phone_voice_ref_v1', 'phone_ambient_v1', 'phone_motion_reduce_v1', 'phone_ao_checkin_v1', 'phone_ao_call_seen_v1', 'phone_bi_call_cfg_v1', 'phone_bi_call_state_v1', 'phone_clock_widget_lunar', 'phone_token_stats_v1', 'syscenter_cc_v1', 'syscenter_notif_v1', 'phone_island_settings_v1', 'phone_battery_pct', 'phone_cloud_user_id_v1', 'phone_location_last_v1', 'phone_manual_contacts_v1', 'phone_call_log_v1', 'phone_sms_v1', 'phone_album_local_v1', 'phone_album_favs_v1', 'phone_weibo_posts_v1', 'phone_music_list_v1', 'phone_music_echo_v1', 'phone_voice_clones_v1', 'phone_ringtone_v1', 'phone_voicemail_v1', 'phone_favorites_v1'],
        memory: ['mc_long_v1', 'mc_world_v1', 'worldbook_global_v1', 'global_api_config_v1', 'global_api_presets_v1', 'backend_api_cfg_v1', 'phone_asr_cfg', 'phone_minimax_cfg', 'phone_vision_cfg'],
        backup: ['phone_backups_v1', 'phone_undo_v1', 'phone_ctx_notes_v1', 'char:imported_chats_v1'],
        cinema: ['cinema_progress_v1', 'cinema_notes_v1', 'cinema_chat_v1', 'cinema_tickets_v1', 'cinema_settings_v1'],
        shelf: ['groupp_shelf_v1', 'groupp_photo_saved_v1', 'groupp_vrm_v1', 'char_stage_v1', 'char_imported_v1'],
        misc: ['b_bubble_custom_css', 'b_bubble_scope', 'ahui_notebook_photo']
    };
    var namespaces = {
        charOwned: ['char:imported_chats_v1', 'char_inner_log_v1', 'char_chords_v1', 'char_daily_rules_v1', 'char_inner_switches_v1', 'char_goals_v1', 'char_promises_v1', 'char_inner_state_v1', 'char_drives_v1', 'char_dreams_v1', 'char_card_import_v1', 'char_special_dates_v1', 'char_proactive_state_v1', 'char_humanize_v1', 'char_imported_v1', 'char_stage_v1', 'phone_my_persona', 'phone_my_persona_data', 'os_character'],
        systemPrefixes: ['phone_', 'cike_', 'wx_', 'ck_', 'iconsystem', 'guichao.', 'guichao_', 'mc_', 'novel_', 'coread_', 'read_', 'sys', 'desktop_', 'nobeidanci_', 'duet_', 'tarot_', 'otome_', 'focus_', 'cinema_', 'groupp_', 'b_', 'ahui_', 'sealed_', 'wake_', 'worldbook_', 'backend_', 'global_']
    };
    var seen = {}, total = 0;
    Object.keys(domains).forEach(function (d) { domains[d].forEach(function (k) { if (!seen[k]) { seen[k] = 1; total++; } }); });
    return { domains: domains, namespaces: namespaces,
        dynamic: ['<role>::phone_cache'],
        conflicts: [],
        total: total,
        generated: '2026-11-26',
        notes: [
            'phone_wechat_store_v1 是已退役版本：启动时删掉、不再当数据读；现用 v2，属版本更替、非冲突。',
            'phone_my_persona（字符串）与 phone_my_persona_data（对象）是两个不同键，形状各一、非冲突。',
            'phone_settings_v3 是多写者共享对象（设置页 + 桌宠 deskPet 字段）：同形状合并写，非同名异构；若某写者整对象覆盖会丢字段，属既有风险、本组未动。',
            'phone_ui_prefs_v1.themeCustom 子字段分歧：T 组 A22 形状是 {c1, c2}，AC 组实际写入 {h, s, l, hex}；同一键的子字段两种形状，AA 不修、AppTheme 做双形状兼容读，待 T/AC 统一约定。',
            'AC 的 heatmapData 用补零 dayStr 直接查 focus.days，但 N 组写的是非补零键，会查不到既有专注记录；AA 的 HeatmapData 两侧先归一化、返回真实值，AC 侧待修、AA 不动 AC 代码。',
            '习惯三键并存未定 canonical：habits_v1 / habit_checkins_v1 / phone_habit_v1，AC 只读探测三者；AD 组未合入，AA 不定。',
            'phone_widgets_v1（AC 商店式组件）与 desktop_widgets_v2（旧桌面组件）是两个不同键、各自形状，非冲突。',
            'focus_log_v1/focus_state_v1 归 focus 域，乙游 3D 家专注面板只读 focus_log_v1，不另写键。',
            'T 组 A20/A21/A22 已合入：本清单域划分与 A20 命名空间（charOwned/system）对齐；guichao_mem_index_v1 为 A21 记忆索引，只读复用 guichao.memories.v1。'
        ] };
})();
```
