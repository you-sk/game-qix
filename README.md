# Qix Game

Classic Qix arcade game implementation in JavaScript/HTML5 Canvas.

## Overview
Qixは1981年にTaitoから発売されたアーケードゲームの再現です。プレイヤーは画面上で線を引いて領域を塗りつぶし、75%以上の画面を占有することを目指します。

## How to Play
- **矢印キー**: プレイヤーの移動（4方向）
- **スペースキー**: 線を引く（押し続けている間）
- **Enter**: ゲーム開始/再開
- **P**: 一時停止
- **R**: リスタート

## Game Rules
1. 外周上を移動し、スペースキーで線を引いて領域を作成
2. Qix（紫色の線）を避けながら領域を塗りつぶす
3. Sparx（赤い点）は外周上を移動する敵
4. 75%以上の領域を塗りつぶすとレベルクリア
5. 線を引いている最中にQixに触れるとライフを失う

## Features
- サイバーパンク風のビジュアルデザイン
- スムーズな60FPSアニメーション
- レベルシステム（難易度上昇）
- スコアシステム
- ゲームオーバー時のモーダル表示

## Known Issues
- 塗りつぶし領域の境界から新しい線を引く機能が不完全
  - 現在は外周から外周への塗りつぶしとUターンケースのみ正常動作
  - 塗りつぶし済み領域を拡張する塗りつぶしは今後の改善課題

## Technical Details
- Pure JavaScript (ES6+)
- HTML5 Canvas API
- No external dependencies

## How to Run
1. Clone this repository
2. Open `index.html` in a modern web browser
3. Or run a local server:
   ```bash
   python3 -m http.server 8080
   ```
   Then access http://localhost:8080

## Future Improvements
- [ ] 塗りつぶし領域からの線引き機能の完全実装
- [ ] サウンドエフェクトの追加
- [ ] タッチデバイス対応
- [ ] ハイスコア保存機能
- [ ] より多様な敵キャラクターの追加

## License
This is a fan recreation for educational purposes.