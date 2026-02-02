import React from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';

interface BoardProps {
    game: Chess;
    onPieceDrop: (sourceSquare: string, targetSquare: string, piece: string) => boolean;
    boardOrientation?: 'white' | 'black';
}

const Board: React.FC<BoardProps> = ({ game, onPieceDrop, boardOrientation = 'white' }) => {
    return (
        <div style={{ maxWidth: '600px', width: '100%', margin: '0 auto' }}>
            <Chessboard
                id="BasicBoard"
                position={game.fen()}
                onPieceDrop={onPieceDrop}
                boardOrientation={boardOrientation}
                customDarkSquareStyle={{ backgroundColor: '#779954' }}
                customLightSquareStyle={{ backgroundColor: '#e9edcc' }}
            />
        </div>
    );
};

export default Board;
