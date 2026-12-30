package com.despertoapp.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.View;

/** Circular progress ring towards the next level. */
class RingView extends View {
    private final Paint track = new Paint(Paint.ANTI_ALIAS_FLAG), arc = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF r = new RectF();
    private float progress;

    RingView(Context c) {
        super(c);
        float d = c.getResources().getDisplayMetrics().density;
        track.setStyle(Paint.Style.STROKE); track.setStrokeWidth(12 * d); track.setColor(0xFF2E221C);
        arc.setStyle(Paint.Style.STROKE); arc.setStrokeWidth(12 * d); arc.setColor(0xFFE0A96D);
        arc.setStrokeCap(Paint.Cap.ROUND);
    }

    void setProgress(float p) { progress = Math.max(0, Math.min(1, p)); invalidate(); }

    @Override protected void onDraw(Canvas c) {
        float pad = track.getStrokeWidth() / 2 + 2;
        r.set(pad, pad, getWidth() - pad, getHeight() - pad);
        c.drawArc(r, 0, 360, false, track);
        if (progress > 0) c.drawArc(r, -90, 360 * progress, false, arc);
    }
}
