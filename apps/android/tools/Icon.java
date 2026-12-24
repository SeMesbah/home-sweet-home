import java.awt.image.BufferedImage;
import java.io.File;
import java.io.IOException;
import javax.imageio.ImageIO;

/**
 * Writes the launcher picture from public/icons/icon-maskable-512.png. Android cuts a third off the
 * edges, so the sky goes on there. Every pixel of the house stays a whole number of dots wide.
 */
public final class Icon {
    /** The drawing in the file: 32 pixels, each 12 dots wide, with sky around it. */
    private static final int PIXELS = 32;
    private static final int DOTS = 12;

    public static void main(String[] args) throws IOException {
        BufferedImage picture = ImageIO.read(new File(args[0]));
        write(picture, 432, 7, new File(args[1], "mipmap-xxxhdpi"));
        write(picture, 324, 5, new File(args[1], "mipmap-xxhdpi"));
    }

    private static void write(BufferedImage picture, int size, int scale, File folder) throws IOException {
        int border = (size - PIXELS * scale) / 2;
        int start = (picture.getWidth() - PIXELS * DOTS) / 2;
        BufferedImage out = new BufferedImage(size, size, BufferedImage.TYPE_INT_RGB);
        for (int y = 0; y < size; y++) {
            for (int x = 0; x < size; x++) {
                out.setRGB(x, y, picture.getRGB(at(x, border, scale, start), at(y, border, scale, start)));
            }
        }
        folder.mkdirs();
        ImageIO.write(out, "png", new File(folder, "house.png"));
    }

    private static int at(int dot, int border, int scale, int start) {
        int pixel = Math.min(PIXELS - 1, Math.max(0, Math.floorDiv(dot - border, scale)));
        return start + pixel * DOTS + DOTS / 2;
    }
}
